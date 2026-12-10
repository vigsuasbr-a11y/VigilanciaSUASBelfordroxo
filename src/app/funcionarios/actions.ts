"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import {
  archiveManagedPublication,
  normalizePublicationStatus,
  saveManagedPublication,
  uploadPublicationImage,
} from "@/services/publicacoes";
import {
  cleanObservationText,
  dateToDatabase,
  isValidEmail as isValidMaskedEmail,
  looksLikeImportedDateText,
  maskEmail,
  normalizeWhitespace,
  onlyDigits,
  sanitizeCpfForDatabase,
  sanitizeEmailForDatabase,
  sanitizePhoneForDatabase,
} from "@/lib/forms/masks";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeEscolaridadeOption } from "@/lib/funcionarios/escolaridades";
import { isInadh } from "@/lib/funcionarios/lotacao";
import { isLeaveType } from "@/lib/funcionarios/frequencia";
import { canManageFuncionarios } from "@/lib/permissions/roles";
import type { Database, Json, UserRole } from "@/types/database.types";

type FuncionarioInsert = Database["public"]["Tables"]["funcionarios"]["Insert"];
type FuncionarioUpdate = Database["public"]["Tables"]["funcionarios"]["Update"];
type UnidadeInsert = Database["public"]["Tables"]["unidades"]["Insert"];
type UnidadeUpdate = Database["public"]["Tables"]["unidades"]["Update"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];
type FuncionarioPayload = FuncionarioUpdate & {
  nome: string;
  status: string;
};
type UnidadePayload = UnidadeUpdate & {
  nome: string;
  tipo: string;
};
type UserAuditAction =
  | "user_created"
  | "user_updated"
  | "user_role_changed"
  | "user_deactivated"
  | "user_reactivated"
  | "password_updated";

const allowedRoles = new Set<UserRole>([
  "administrador",
  "operador",
  "consulta",
]);

export async function createUserAction(formData: FormData) {
  const { user, profile } = await requireActiveProfile();
  const supabase = await requireSupabase();
  const admin = createSupabaseAdminClient();

  if (profile.role !== "administrador") {
    redirectUsersNotice("acesso-restrito");
  }

  if (!admin) {
    redirectUsersNotice("config-admin-ausente");
  }

  const fullName = readText(formData, "full_name");
  const email = normalizeEmail(readString(formData, "email"));
  const password = readString(formData, "password");
  const passwordConfirmation = readString(formData, "password_confirmation");
  const role = readUserRole(formData);
  const isActive = readUserActive(formData);

  if (!fullName) redirectUsersNotice("usuario-nome-obrigatorio");
  if (!isValidEmail(email)) redirectUsersNotice("usuario-email-invalido");
  if (!role) redirectUsersNotice("usuario-perfil-obrigatorio");
  if (password.length < 6) redirectUsersNotice("usuario-senha-fraca");
  if (password !== passwordConfirmation) {
    redirectUsersNotice("usuario-senhas-diferentes");
  }

  const existingProfile = await findProfileByEmail(supabase, email);
  if (existingProfile) {
    redirectUsersNotice("usuario-email-existente");
  }

  const { data: authResult, error: authError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
      },
    });

  const createdUser = authResult.user;

  if (authError || !createdUser) {
    redirectUsersNotice(
      isDuplicateAuthError(authError?.message)
        ? "usuario-email-existente"
        : "erro-criar-usuario",
    );
  }

  const { error: profileError } = await supabase.from("profiles").insert({
    id: createdUser.id,
    full_name: fullName,
    email,
    role,
    is_active: isActive,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(createdUser.id);
    redirectUsersNotice(
      isDuplicateDatabaseError(profileError.code)
        ? "usuario-email-existente"
        : "erro-criar-usuario",
    );
  }

  await writeUserAudit("user_created", user.id, createdUser.id, null, {
    role,
    is_active: isActive,
  });

  revalidatePath("/funcionarios");
  redirectUsersNotice("usuario-criado");
}

export async function updateUserAction(formData: FormData) {
  const { user, profile } = await requireActiveProfile();
  const supabase = await requireSupabase();
  const id = readString(formData, "id");
  const fullName = readText(formData, "full_name");
  const email = normalizeEmail(readString(formData, "email"));
  const role = readUserRole(formData);
  const isActive = readUserActive(formData);

  if (profile.role !== "administrador") {
    redirectUsersNotice("acesso-restrito");
  }

  if (!id) redirectUsersNotice("usuario-nao-encontrado");
  if (!fullName) redirectUsersNotice("usuario-nome-obrigatorio");
  if (!isValidEmail(email)) redirectUsersNotice("usuario-email-invalido");
  if (!role) redirectUsersNotice("usuario-perfil-obrigatorio");

  const current = await getProfileById(supabase, id);
  if (!current) redirectUsersNotice("usuario-nao-encontrado");

  await ensureAdminAccessContinuity(supabase, current, role, isActive);
  ensureSelfAccessConfirmed(formData, user.id, current, role, isActive);

  const emailChanged = normalizeEmail(current.email) !== email;
  let admin = null;

  if (emailChanged) {
    admin = createSupabaseAdminClient();
    if (!admin) redirectUsersNotice("config-admin-ausente");

    const existingProfile = await findProfileByEmail(supabase, email);
    if (existingProfile && existingProfile.id !== id) {
      redirectUsersNotice("usuario-email-existente");
    }

    const { error: authError } = await admin.auth.admin.updateUserById(id, {
      email,
      email_confirm: true,
    });

    if (authError) {
      redirectUsersNotice(
        isDuplicateAuthError(authError.message)
          ? "usuario-email-existente"
          : "erro-atualizar-usuario",
      );
    }
  }

  const updateData: ProfileUpdate = {
    full_name: fullName,
    email,
    role,
    is_active: isActive,
  };

  const { error } = await supabase.from("profiles").update(updateData).eq("id", id);

  if (error) {
    if (emailChanged && admin) {
      await admin.auth.admin.updateUserById(id, { email: current.email });
    }
    redirectUsersNotice(
      isDuplicateDatabaseError(error.code)
        ? "usuario-email-existente"
        : "erro-atualizar-usuario",
    );
  }

  await writeUserAudit(resolveUserUpdateAuditAction(current, role, isActive), user.id, id, current, {
    role,
    is_active: isActive,
  });

  revalidatePath("/funcionarios");
  redirectUsersNotice(resolveUserUpdateNotice(current, role, isActive));
}

export async function changeUserRoleAction(formData: FormData) {
  const { user, profile } = await requireActiveProfile();
  const supabase = await requireSupabase();
  const id = readString(formData, "id");
  const role = readUserRole(formData);

  if (profile.role !== "administrador") {
    redirectUsersNotice("acesso-restrito");
  }

  if (!id) redirectUsersNotice("usuario-nao-encontrado");
  if (!role) redirectUsersNotice("usuario-perfil-obrigatorio");

  const current = await getProfileById(supabase, id);
  if (!current) redirectUsersNotice("usuario-nao-encontrado");

  await ensureAdminAccessContinuity(supabase, current, role, current.is_active);
  ensureSelfAccessConfirmed(formData, user.id, current, role, current.is_active);

  const { error } = await supabase
    .from("profiles")
    .update({ role })
    .eq("id", id);

  if (error) redirectUsersNotice("erro-alterar-perfil");

  await writeUserAudit("user_role_changed", user.id, id, current, {
    role,
    is_active: current.is_active,
  });

  revalidatePath("/funcionarios");
  redirectUsersNotice("perfil-alterado");
}

export async function setUserActiveAction(formData: FormData) {
  const { user, profile } = await requireActiveProfile();
  const supabase = await requireSupabase();
  const id = readString(formData, "id");
  const isActive = readUserActive(formData);

  if (profile.role !== "administrador") {
    redirectUsersNotice("acesso-restrito");
  }

  if (!id) redirectUsersNotice("usuario-nao-encontrado");

  const current = await getProfileById(supabase, id);
  if (!current) redirectUsersNotice("usuario-nao-encontrado");

  await ensureAdminAccessContinuity(supabase, current, current.role, isActive);
  ensureSelfAccessConfirmed(formData, user.id, current, current.role, isActive);

  const { error } = await supabase
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) {
    redirectUsersNotice(isActive ? "erro-reativar-usuario" : "erro-desativar-usuario");
  }

  await writeUserAudit(
    isActive ? "user_reactivated" : "user_deactivated",
    user.id,
    id,
    current,
    {
      role: current.role,
      is_active: isActive,
    },
  );

  revalidatePath("/funcionarios");
  redirectUsersNotice(isActive ? "usuario-reativado" : "usuario-desativado");
}

export async function updateUserPasswordAction(formData: FormData) {
  const { user, profile } = await requireActiveProfile();
  const supabase = await requireSupabase();
  const admin = createSupabaseAdminClient();
  const id = readString(formData, "id");
  const password = readString(formData, "password");
  const passwordConfirmation = readString(formData, "password_confirmation");

  if (profile.role !== "administrador") {
    redirectUsersNotice("acesso-restrito");
  }

  if (!admin) {
    redirectUsersNotice("config-admin-ausente");
  }

  const target = id ? await getProfileById(supabase, id) : null;
  if (!target) redirectUsersNotice("usuario-nao-encontrado");
  if (password.length < 6) redirectUsersNotice("usuario-senha-fraca");
  if (password !== passwordConfirmation) {
    redirectUsersNotice("usuario-senhas-diferentes");
  }

  const { error } = await admin.auth.admin.updateUserById(target.id, {
    password,
  });

  if (error) redirectUsersNotice("erro-alterar-senha");

  await writeUserAudit(
    "password_updated",
    user.id,
    target.id,
    target,
    { role: target.role, is_active: target.is_active },
  );

  revalidatePath("/funcionarios");
  redirectUsersNotice("senha-atualizada");
}

export async function saveEmployeeLeaveAction(formData: FormData) {
  const { profile } = await requireActiveProfile();
  const supabase = await requireSupabase();
  const id = readString(formData, "funcionario_id");
  if (!canManageFuncionarios(profile.role)) redirect("/funcionarios?view=employees&notice=acesso-restrito");
  if (!/^[a-f0-9-]{36}$/i.test(id)) redirect("/funcionarios?view=employees&notice=funcionario-nao-encontrado");
  const url = `/funcionarios?view=employees&modal=attendance&id=${id}`;
  const tipo = readString(formData, "tipo");
  const inicio = dateToDatabase(readString(formData, "inicio"));
  const fim = dateToDatabase(readString(formData, "fim"));
  const aquisitivoInicioRaw = tipo === "ferias" ? readString(formData, "aquisitivo_inicio") : "";
  const aquisitivoFimRaw = tipo === "ferias" ? readString(formData, "aquisitivo_fim") : "";
  const aquisitivoInicio = dateToDatabase(aquisitivoInicioRaw);
  const aquisitivoFim = dateToDatabase(aquisitivoFimRaw);
  if (!isLeaveType(tipo) || !inicio || !fim || fim < inicio ||
    ((aquisitivoInicioRaw || aquisitivoFimRaw) && (!aquisitivoInicio || !aquisitivoFim || aquisitivoFim < aquisitivoInicio))) {
    redirect(`${url}&notice=periodo-invalido`);
  }
  const { data: employee } = await supabase.from("funcionarios").select("id").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!employee) redirect("/funcionarios?view=employees&notice=funcionario-nao-encontrado");
  const { error } = await supabase.from("funcionario_ausencias").insert({
    funcionario_id: id, tipo, inicio, fim,
    aquisitivo_inicio: aquisitivoInicio, aquisitivo_fim: aquisitivoFim,
  });
  if (error) redirect(`${url}&notice=${error.code === "23505" ? "periodo-ja-cadastrado" : "erro-salvar-periodo"}`);
  revalidatePath("/funcionarios");
  redirect(`${url}&notice=periodo-salvo`);
}

export async function saveFuncionarioAction(formData: FormData) {
  const { user, profile } = await requireActiveProfile();
  const supabase = await requireSupabase();
  const id = readString(formData, "id");
  const isEditing = Boolean(id);
  const data = funcionarioPayload(formData, user.id);

  if (!canManageFuncionarios(profile.role)) {
    redirect("/funcionarios?view=employees&notice=acesso-restrito");
  }

  if (!data.nome) {
    redirect("/funcionarios?view=employees&notice=nome-obrigatorio");
  }

  if (isEditing) {
    const { data: current, error: currentError } = await supabase
      .from("funcionarios")
      .select("id,status,legacy_id")
      .eq("id", id)
      .maybeSingle();

    if (currentError || !current) {
      redirect("/funcionarios?view=employees&notice=funcionario-nao-encontrado");
    }

    const { error } = await supabase
      .from("funcionarios")
      .update(data)
      .eq("id", id);

    if (error) {
      console.error("[funcionarios] erro ao atualizar funcionario", error);
      redirect(
        `/funcionarios?view=employees&notice=${employeeSaveNotice(
          error,
          "erro-salvar-funcionario",
        )}`,
      );
    }

    if (current.status !== data.status) {
      const { error: historyError } = await supabase.from("historico_movimentacoes").insert({
        funcionario_id: id,
        funcionario_legacy_id: current.legacy_id,
        status_anterior: current.status,
        status_novo: data.status ?? "Ativo",
        data_movimentacao: new Date().toISOString(),
        observacao:
          readNullableString(formData, "historico_observacao") ??
          "Alteração de situação funcional no cadastro",
        performed_by: user.id,
        metadata: { source: "portal-web" },
      });

      if (historyError) {
        console.error("[funcionarios] erro ao registrar historico", historyError);
      }
    }
  } else {
    const insertData: FuncionarioInsert = {
      ...data,
      created_by: user.id,
      updated_by: user.id,
      metadata: {
        source: "portal-web",
        created_by_role: profile.role,
      },
    };

    const { data: created, error } = await supabase
      .from("funcionarios")
      .insert(insertData)
      .select("id,status,legacy_id")
      .single();

    if (error || !created) {
      console.error("[funcionarios] erro ao criar funcionario", error);
      redirect(
        `/funcionarios?view=employees&notice=${employeeSaveNotice(
          error,
          "erro-criar-funcionario",
        )}`,
      );
    }

    const { error: historyError } = await supabase.from("historico_movimentacoes").insert({
      funcionario_id: created.id,
      funcionario_legacy_id: created.legacy_id,
      status_anterior: null,
      status_novo: created.status,
      data_movimentacao: new Date().toISOString(),
      observacao: "Cadastro inicial",
      performed_by: user.id,
      metadata: { source: "portal-web" },
    });

    if (historyError) {
      console.error("[funcionarios] erro ao registrar historico inicial", historyError);
    }
  }

  revalidatePath("/funcionarios");
  redirect(
    `/funcionarios?view=employees&notice=${
      isEditing ? "funcionario-atualizado" : "funcionario-criado"
    }`,
  );
}

export async function softDeleteFuncionarioAction(formData: FormData) {
  const { user, profile } = await requireActiveProfile();
  const supabase = await requireSupabase();
  const id = readString(formData, "id");

  if (!canManageFuncionarios(profile.role)) {
    redirect("/funcionarios?view=employees&notice=acesso-restrito");
  }

  if (!id) {
    redirect("/funcionarios?view=employees&notice=funcionario-nao-encontrado");
  }

  const { error } = await supabase
    .from("funcionarios")
    .update({
      deleted_at: new Date().toISOString(),
      updated_by: user.id,
      metadata: { source: "portal-web", deleted_by: user.id },
    })
    .eq("id", id);

  if (error) {
    console.error("[funcionarios] erro ao arquivar funcionario", error);
    redirect("/funcionarios?view=employees&notice=erro-excluir-funcionario");
  }

  revalidatePath("/funcionarios");
  redirect("/funcionarios?view=employees&notice=funcionario-excluido");
}

export async function saveUnidadeAction(formData: FormData) {
  const { user, profile } = await requireActiveProfile();
  const supabase = await requireSupabase();
  const id = readString(formData, "id");
  const data = unidadePayload(formData, user.id);

  if (profile.role !== "administrador") {
    redirect("/funcionarios?view=units&notice=acesso-restrito");
  }

  if (!data.nome || !data.tipo) {
    redirect("/funcionarios?view=units&notice=unidade-obrigatoria");
  }

  const result = id
    ? await supabase.from("unidades").update(data).eq("id", id)
    : await supabase.from("unidades").insert({
        ...(data as UnidadeInsert),
        created_by: user.id,
        updated_by: user.id,
        metadata: { source: "portal-web" },
      });

  if (result.error) {
    redirect("/funcionarios?view=units&notice=erro-salvar-unidade");
  }

  revalidatePath("/funcionarios");
  redirect("/funcionarios?view=units&notice=unidade-salva");
}

export async function deleteUnidadeAction(formData: FormData) {
  const { profile } = await requireActiveProfile();
  const supabase = await requireSupabase();
  const id = readString(formData, "id");

  if (profile.role !== "administrador") {
    redirect("/funcionarios?view=units&notice=acesso-restrito");
  }

  if (!id) {
    redirect("/funcionarios?view=units&notice=unidade-nao-encontrada");
  }

  const { count } = await supabase
    .from("funcionarios")
    .select("id", { count: "exact", head: true })
    .eq("unidade_id", id)
    .is("deleted_at", null);

  if ((count ?? 0) > 0) {
    redirect("/funcionarios?view=units&notice=unidade-em-uso");
  }

  const { error } = await supabase.from("unidades").delete().eq("id", id);

  if (error) {
    redirect("/funcionarios?view=units&notice=erro-excluir-unidade");
  }

  revalidatePath("/funcionarios");
  redirect("/funcionarios?view=units&notice=unidade-excluida");
}

export async function savePublicationAction(formData: FormData) {
  const { user, profile } = await requireActiveProfile();

  if (profile.role !== "administrador") {
    redirect("/funcionarios?view=publications&notice=acesso-restrito");
  }

  const originalSlug = readString(formData, "slug");
  const title = readText(formData, "title");
  const excerpt = readText(formData, "excerpt");
  const requestedDate = readString(formData, "date");
  const date =
    dateToDatabase(requestedDate) ?? new Date().toISOString().slice(0, 10);
  const category = readText(formData, "category") || "Institucional";
  const sourceLabel =
    readText(formData, "source_label") || "Vigilância Socioassistencial";
  const sourceUrl = readNullableText(formData, "source_url") ?? undefined;
  const imageAlt = readNullableText(formData, "image_alt") || title;
  const tags = splitPublicationTags(readString(formData, "tags"));
  const body = splitPublicationBody(readString(formData, "body"));
  const status = normalizePublicationStatus(readString(formData, "status"));
  const featured = readString(formData, "featured") === "on";
  const imageUrl =
    readNullableString(formData, "image_url") ??
    readNullableString(formData, "existing_image") ??
    "";
  const file = formData.get("image_file");
  let image = imageUrl;

  if (!title || !excerpt) {
    redirect("/funcionarios?view=publications&notice=publicacao-obrigatoria");
  }

  if (isUploadedImage(file)) {
    try {
      image = await uploadPublicationImage(file, title);
    } catch (error) {
      console.error("[publicacoes] erro ao enviar imagem", error);
      redirect("/funcionarios?view=publications&notice=erro-salvar-publicacao");
    }
  } else if (isUploadedFile(file)) {
    redirect("/funcionarios?view=publications&notice=publicacao-imagem-invalida");
  }

  if (!image) {
    redirect("/funcionarios?view=publications&notice=publicacao-obrigatoria");
  }

  try {
    await saveManagedPublication({
      originalSlug,
      title,
      date,
      category,
      sourceLabel,
      sourceUrl,
      image,
      imageAlt,
      excerpt,
      body: body.length ? body : [excerpt],
      tags,
      featured,
      status,
      userId: user.id,
    });
  } catch (error) {
    console.error("[publicacoes] erro ao salvar publicacao", error);
    redirect("/funcionarios?view=publications&notice=erro-salvar-publicacao");
  }

  revalidatePath("/publicacoes");
  revalidatePath("/funcionarios");
  redirect(
    `/funcionarios?view=publications&notice=${
      originalSlug ? "publicacao-atualizada" : "publicacao-criada"
    }`,
  );
}

export async function archivePublicationAction(formData: FormData) {
  const { user, profile } = await requireActiveProfile();
  const slug = readString(formData, "slug");

  if (profile.role !== "administrador") {
    redirect("/funcionarios?view=publications&notice=acesso-restrito");
  }

  if (!slug) {
    redirect("/funcionarios?view=publications&notice=publicacao-nao-encontrada");
  }

  let archived = false;

  try {
    archived = await archiveManagedPublication(slug, user.id);
  } catch (error) {
    console.error("[publicacoes] erro ao arquivar publicacao", error);
    redirect("/funcionarios?view=publications&notice=erro-arquivar-publicacao");
  }

  if (!archived) {
    redirect("/funcionarios?view=publications&notice=publicacao-nao-encontrada");
  }

  revalidatePath("/publicacoes");
  revalidatePath("/funcionarios");
  redirect("/funcionarios?view=publications&notice=publicacao-arquivada");
}

async function requireSupabase() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect("/login?redirectTo=/funcionarios");
  }
  return supabase;
}

async function requireActiveProfile() {
  const { user, profile, isSupabaseReady } = await getCurrentUser();

  if (!isSupabaseReady || !user) {
    redirect("/login?redirectTo=/funcionarios");
  }

  if (!profile?.is_active) {
    redirect("/acesso-negado?from=/funcionarios");
  }

  return { user, profile };
}

async function getProfileById(
  supabase: Awaited<ReturnType<typeof requireSupabase>>,
  id: string,
) {
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  return data;
}

async function findProfileByEmail(
  supabase: Awaited<ReturnType<typeof requireSupabase>>,
  email: string,
) {
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .ilike("email", email)
    .maybeSingle();

  return data;
}

async function ensureAdminAccessContinuity(
  supabase: Awaited<ReturnType<typeof requireSupabase>>,
  current: ProfileRow,
  nextRole: UserRole,
  nextActive: boolean,
) {
  const removesActiveAdmin =
    current.role === "administrador" &&
    current.is_active &&
    (nextRole !== "administrador" || !nextActive);

  if (!removesActiveAdmin) {
    return;
  }

  const { count } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "administrador")
    .eq("is_active", true);

  if ((count ?? 0) <= 1) {
    redirectUsersNotice("ultimo-admin");
  }
}

function ensureSelfAccessConfirmed(
  formData: FormData,
  actorId: string,
  current: ProfileRow,
  nextRole: UserRole,
  nextActive: boolean,
) {
  const changesOwnSensitiveAccess =
    current.id === actorId &&
    current.is_active &&
    (!nextActive ||
      (current.role === "administrador" && nextRole !== "administrador"));

  if (
    changesOwnSensitiveAccess &&
    readString(formData, "confirm_self_change") !== "true"
  ) {
    redirectUsersNotice("autoalteracao-confirmacao");
  }
}

async function writeUserAudit(
  action: UserAuditAction,
  actorId: string,
  targetId: string,
  oldProfile: Pick<ProfileRow, "role" | "is_active"> | null,
  newProfile: Pick<ProfileRow, "role" | "is_active"> | null,
) {
  const admin = createSupabaseAdminClient();

  if (!admin) {
    return;
  }

  await admin.from("audit_logs").insert({
    actor_id: actorId,
    action,
    entity_type: "profile",
    entity_id: targetId,
    old_values: oldProfile ? profileAuditSnapshot(oldProfile) : null,
    new_values: newProfile ? profileAuditSnapshot(newProfile) : null,
    metadata: { source: "portal-web" } as Json,
  });
}

function profileAuditSnapshot(profile: Pick<ProfileRow, "role" | "is_active">) {
  return {
    role: profile.role,
    is_active: profile.is_active,
  } as Json;
}

function resolveUserUpdateAuditAction(
  current: ProfileRow,
  nextRole: UserRole,
  nextActive: boolean,
): UserAuditAction {
  if (current.role !== nextRole) return "user_role_changed";
  if (current.is_active && !nextActive) return "user_deactivated";
  if (!current.is_active && nextActive) return "user_reactivated";
  return "user_updated";
}

function resolveUserUpdateNotice(
  current: ProfileRow,
  nextRole: UserRole,
  nextActive: boolean,
) {
  if (current.role !== nextRole) return "perfil-alterado";
  if (current.is_active && !nextActive) return "usuario-desativado";
  if (!current.is_active && nextActive) return "usuario-reativado";
  return "usuario-atualizado";
}

function readUserRole(formData: FormData) {
  const role = readString(formData, "role") as UserRole;
  return allowedRoles.has(role) ? role : null;
}

function readUserActive(formData: FormData) {
  const value = readString(formData, "is_active").toLowerCase();
  return !["false", "0", "inativo", "inativa"].includes(value);
}

function employeeSaveNotice(
  error: { code?: string; message?: string } | null,
  fallback: string,
) {
  if (!error) return fallback;

  if (error.code === "42501" || /row-level security|permission/i.test(error.message ?? "")) {
    return "acesso-restrito";
  }

  if (
    error.code === "23514" ||
    /invalid input syntax|violates check constraint/i.test(error.message ?? "")
  ) {
    return "dados-funcionario-invalidos";
  }

  return fallback;
}

function normalizeEmail(value: string) {
  return maskEmail(value).trim().toLowerCase();
}

function isValidEmail(value: string) {
  return isValidMaskedEmail(value);
}

function isDuplicateAuthError(message = "") {
  return /already|exists|registered|duplicate/i.test(message);
}

function isDuplicateDatabaseError(code = "") {
  return code === "23505";
}

function redirectUsersNotice(code: string): never {
  redirect(`/funcionarios?view=users&notice=${code}`);
}

function funcionarioPayload(formData: FormData, userId: string): FuncionarioPayload {
  const rawCpf = readNullableString(formData, "cpf");
  const cpf = rawCpf ? sanitizeCpfForDatabase(rawCpf) : null;
  const status = readNullableString(formData, "status") ?? "Ativo";
  const vinculo = readNullableText(formData, "vinculo");
  const hasExtendedFields = formData.has("cep");
  const hasInadhPeriod = hasExtendedFields && isInadh(vinculo);
  const inicio = hasInadhPeriod ? readEmployeeDate(formData, "inadh_inicio") : null;
  const fim = hasInadhPeriod ? readEmployeeDate(formData, "inadh_fim") : null;
  const cep = onlyDigits(readNullableString(formData, "cep"));
  const origem = formData.get("confirmar_cessao_origem") === "sim";
  const destino = formData.get("confirmar_cessao_destino") === "sim";
  const secretariaOrigem = origem ? readNullableText(formData, "cedido_origem") : null;
  const secretariaDestino = destino ? readNullableText(formData, "cedido_destino") : null;

  if (rawCpf && !cpf) {
    redirect("/funcionarios?view=employees&notice=dados-funcionario-invalidos");
  }
  if ((inicio && fim && inicio > fim) || (cep && cep.length !== 8) ||
    (origem && !secretariaOrigem) || (destino && !secretariaDestino)) {
    redirect("/funcionarios?view=employees&notice=dados-funcionario-invalidos");
  }

  return {
    nome: readText(formData, "nome"),
    cpf,
    cpf_normalized: cpf,
    nascimento: readEmployeeDate(formData, "nascimento", { noFuture: true }),
    cargo: readNullableText(formData, "cargo"),
    ...(hasExtendedFields && {
      cep: cep || null,
      bairro: readNullableText(formData, "bairro"),
      estado: readNullableText(formData, "estado"),
      cidade: readNullableText(formData, "cidade"),
      numero: readNullableText(formData, "numero"),
      complemento: readNullableText(formData, "complemento"),
      setor_categoria: readNullableText(formData, "setor_categoria"),
      documento_funcional: readNullableText(formData, "documento_funcional"),
      cedido_origem: secretariaOrigem,
      cedido_destino: secretariaDestino,
    }),
    ...(hasInadhPeriod && { inadh_inicio: inicio, inadh_fim: fim }),
    ...(formData.has("das") && {
      endereco: readNullableText(formData, "endereco"),
      pis: readNullableText(formData, "pis"),
      das: readNullableText(formData, "das"),
      matricula: readNullableText(formData, "matricula"),
      funcao: readNullableText(formData, "funcao"),
      titulo_eleitor: readNullableText(formData, "titulo_eleitor"),
      zona_eleitoral: readNullableText(formData, "zona_eleitoral"),
      secao_eleitoral: readNullableText(formData, "secao_eleitoral"),
      registro_conselho: readNullableText(formData, "registro_conselho"),
      estado_civil: readNullableText(formData, "estado_civil"),
      tipo_sanguineo: readNullableText(formData, "tipo_sanguineo"),
      sexo: readNullableText(formData, "sexo"),
      naturalidade: readNullableText(formData, "naturalidade"),
      nacionalidade: readNullableText(formData, "nacionalidade"),
      nome_pai: readNullableText(formData, "nome_pai"),
      nome_mae: readNullableText(formData, "nome_mae"),
    }),
    setor: readNullableText(formData, "setor"),
    escolaridade: normalizeEscolaridadeOption(readNullableText(formData, "escolaridade")),
    unidade_id: readNullableString(formData, "unidade_id"),
    vinculo,
    carga_horaria: readNullableText(formData, "carga_horaria"),
    telefone: readEmployeePhone(formData, "telefone"),
    email: readEmployeeEmail(formData, "email"),
    admissao: readEmployeeDate(formData, "admissao"),
    ...(status === "Exonerado"
      ? formData.has("data_exoneracao") && { data_exoneracao: readEmployeeDate(formData, "data_exoneracao") }
      : { data_exoneracao: null }),
    status,
    observacoes: cleanObservationText(readNullableText(formData, "observacoes")),
    updated_by: userId,
  };
}

function unidadePayload(formData: FormData, userId: string): UnidadePayload {
  const status = readString(formData, "status");

  return {
    nome: readText(formData, "nome"),
    tipo: readText(formData, "tipo"),
    status: status === "inativa" ? "inativa" : "ativa",
    endereco: readNullableText(formData, "endereco"),
    coordenador: readNullableText(formData, "coordenador"),
    telefone: readUnitPhone(formData, "telefone"),
    updated_by: userId,
  };
}

function readString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function readNullableString(formData: FormData, key: string) {
  const value = readString(formData, key);
  return value || null;
}

function readText(formData: FormData, key: string) {
  return normalizeWhitespace(readString(formData, key));
}

function readNullableText(formData: FormData, key: string) {
  const value = readText(formData, key);
  return value || null;
}

function splitPublicationBody(value: string) {
  return value
    .split(/\r?\n\s*\r?\n/g)
    .map((item) => normalizeWhitespace(item))
    .filter(Boolean);
}

function splitPublicationTags(value: string) {
  return value
    .split(",")
    .map((item) => normalizeWhitespace(item))
    .filter(Boolean);
}

function isUploadedFile(value: FormDataEntryValue | null): value is File {
  return typeof File !== "undefined" && value instanceof File && value.size > 0;
}

function isUploadedImage(value: FormDataEntryValue | null): value is File {
  return isUploadedFile(value) && value.type.startsWith("image/");
}

function readEmployeeDate(
  formData: FormData,
  key: string,
  options: { noFuture?: boolean } = {},
) {
  const value = readNullableString(formData, key);
  if (!value) return null;

  const normalized = dateToDatabase(value, options);
  if (!normalized) {
    redirect("/funcionarios?view=employees&notice=dados-funcionario-invalidos");
  }

  return normalized;
}

function readEmployeePhone(formData: FormData, key: string) {
  const value = readNullableString(formData, key);
  if (!value) return null;

  const normalized = sanitizePhoneForDatabase(value);
  if (!normalized && !looksLikeImportedDateText(value)) {
    redirect("/funcionarios?view=employees&notice=dados-funcionario-invalidos");
  }

  return normalized;
}

function readUnitPhone(formData: FormData, key: string) {
  const value = readNullableString(formData, key);
  if (!value) return null;

  const normalized = sanitizePhoneForDatabase(value);
  if (!normalized && !looksLikeImportedDateText(value)) {
    redirect("/funcionarios?view=units&notice=erro-salvar-unidade");
  }

  return normalized;
}

function readEmployeeEmail(formData: FormData, key: string) {
  const value = readNullableString(formData, key);
  if (!value) return null;

  const normalized = sanitizeEmailForDatabase(value);
  if (!normalized) {
    redirect("/funcionarios?view=employees&notice=dados-funcionario-invalidos");
  }

  return normalized;
}
