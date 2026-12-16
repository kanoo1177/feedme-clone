import { convertUrl } from "@/lib/convert/convert";
import {
  ConvertError,
  ERROR_COPY,
  type ConvertErrorCode,
} from "@/lib/convert/errors";

const STATUS: Record<ConvertErrorCode, number> = {
  invalid: 400,
  blocked: 403,
  fetch: 502,
  "not-html": 415,
  "no-body": 422,
};

function failure(code: ConvertErrorCode, reason?: string) {
  const copy = ERROR_COPY[code];
  return Response.json(
    { error: { code, title: copy.title, description: reason ?? copy.description } },
    { status: STATUS[code] },
  );
}

export async function POST(request: Request) {
  let url: unknown;
  try {
    ({ url } = await request.json());
  } catch {
    return failure("invalid");
  }
  if (typeof url !== "string") return failure("invalid");

  try {
    return Response.json(await convertUrl(url));
  } catch (error) {
    if (error instanceof ConvertError) return failure(error.code, error.reason);
    console.error("convert failed", error);
    return failure("fetch");
  }
}
