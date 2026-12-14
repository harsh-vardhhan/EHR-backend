import 'elysia';

// Elysia 2.0.0-rc.9 removed the ELYSIA_FORM_DATA symbol export that @elysiajs/eden@1.4.9
// imports for TreatyResponse form-data detection. Defining it as an unexported-at-runtime
// unique symbol prevents TypeScript from widening it to `any` in `[ELYSIA_FORM_DATA]: infer Data`.
declare module 'elysia' {
  export const ELYSIA_FORM_DATA: unique symbol;
}
