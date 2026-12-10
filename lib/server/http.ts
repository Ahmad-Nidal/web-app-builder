import { NextResponse } from "next/server";
import { NotFoundError } from "./store";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(message: string | string[], status = 400) {
  return NextResponse.json({ errors: Array.isArray(message) ? message : [message] }, { status });
}

/** Wraps a route handler so thrown errors become clean JSON responses. */
export function route<A extends unknown[]>(handler: (...args: A) => Promise<Response> | Response) {
  return async (...args: A) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof NotFoundError) return fail(error.message, 404);
      console.error(error);
      return fail(error instanceof Error ? error.message : "Unexpected error", 500);
    }
  };
}

export async function body(request: Request): Promise<Record<string, unknown>> {
  try {
    const data = await request.json();
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}
