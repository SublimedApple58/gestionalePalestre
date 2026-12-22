import { UserRole, type PrismaClient } from "@gestionale/db";

import { authorizeSchedaPrint } from "@/lib/services/workout-template-service";

/**
 * Finto Prisma: una scheda `t1` creata da `creator`, assegnata a `mario`
 * (allievo dell'istruttore `coach`) e a `lucia` (allieva di nessuno).
 * `findFirst` applica davvero il filtro di visibilità passato dal servizio.
 */
type Where = {
  id?: string;
  createdById?: string;
  assignments?: { some: { userId?: string; user?: { assignedInstructorId: string } } };
  OR?: Where[];
};

const ASSIGNEES: Record<string, { assignedInstructorId: string | null }> = {
  mario: { assignedInstructorId: "coach" },
  lucia: { assignedInstructorId: null }
};

function matches(where: Where): boolean {
  if (where.OR) {
    return where.OR.some(matches);
  }
  if (where.createdById !== undefined && where.createdById !== "creator") {
    return false;
  }
  const some = where.assignments?.some;
  if (some?.userId !== undefined && !(some.userId in ASSIGNEES)) {
    return false;
  }
  if (some?.user && !Object.values(ASSIGNEES).some((a) => a.assignedInstructorId === some.user?.assignedInstructorId)) {
    return false;
  }
  return true;
}

const prisma = {
  workoutTemplate: {
    findFirst: async ({ where }: { where: Where }) =>
      where.id === "t1" && matches(where) ? { createdById: "creator" } : null
  },
  workoutAssignment: {
    findUnique: async ({ where }: { where: { templateId_userId: { userId: string } } }) => {
      const assignee = ASSIGNEES[where.templateId_userId.userId];
      return assignee ? { user: assignee } : null;
    }
  }
} as unknown as PrismaClient;

const authorize = (role: UserRole, id: string, memberId?: string) =>
  authorizeSchedaPrint(prisma, { templateId: "t1", viewer: { id, role }, memberId });

describe("authorizeSchedaPrint", () => {
  it("iscritto: sempre la sua copia, anche se chiede quella di un altro", async () => {
    await expect(authorize(UserRole.SUBSCRIBER, "mario", "lucia")).resolves.toEqual({
      templateId: "t1",
      memberId: "mario"
    });
  });

  it("iscritto senza assegnazione: non trovata", async () => {
    await expect(authorize(UserRole.SUBSCRIBER, "estraneo")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("admin: copia senza nome dalla scheda, copia personale se assegnata", async () => {
    await expect(authorize(UserRole.ADMIN, "admin")).resolves.toEqual({ templateId: "t1", memberId: null });
    await expect(authorize(UserRole.ADMIN, "admin", "lucia")).resolves.toEqual({
      templateId: "t1",
      memberId: "lucia"
    });
    await expect(authorize(UserRole.ADMIN, "admin", "estraneo")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("istruttore: le schede dei suoi allievi, e la copia personale solo per loro", async () => {
    await expect(authorize(UserRole.INSTRUCTOR, "coach")).resolves.toEqual({ templateId: "t1", memberId: null });
    await expect(authorize(UserRole.INSTRUCTOR, "coach", "mario")).resolves.toEqual({
      templateId: "t1",
      memberId: "mario"
    });
    await expect(authorize(UserRole.INSTRUCTOR, "coach", "lucia")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("istruttore che ha creato la scheda: copia personale per ogni assegnatario", async () => {
    await expect(authorize(UserRole.INSTRUCTOR, "creator", "lucia")).resolves.toEqual({
      templateId: "t1",
      memberId: "lucia"
    });
  });

  it("istruttore senza legami con la scheda: non trovata", async () => {
    await expect(authorize(UserRole.INSTRUCTOR, "altro")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
