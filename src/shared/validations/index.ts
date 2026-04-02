import { Request } from "express";
import z from "zod";

// Request schema type
type RequestSchema = z.ZodObject<{
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}>;

export async function validateAsync<T extends RequestSchema>(
  schema: T,
  req: Request
): Promise<z.infer<T>> {
  return schema.parseAsync({
    body: req.body,
    query: req.query,
    params: req.params,
  });
}
