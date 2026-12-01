export class AppError extends Error {
  constructor(public code: string, message: string, public status = 400, public details?: unknown) {
    super(message);
  }
}
export const notFound = (what = "Recurso") => new AppError("nao_encontrado", `${what} não encontrado.`, 404);
export const forbidden = () => new AppError("proibido", "Acesso negado.", 403);
export const unauthorized = () => new AppError("nao_autenticado", "Faça login para continuar.", 401);
