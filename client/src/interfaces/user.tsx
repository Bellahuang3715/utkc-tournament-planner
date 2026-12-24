import type { UserPublic, UserToRegister, UserToUpdate } from "../openapi/types.gen";

/** API shapes come from the generated OpenAPI client. */
export type {
  UserAccountType,
  UserPasswordToUpdate,
  UserPublic,
  UserPublicResponse,
  UserToRegister,
  UserToUpdate,
} from "../openapi/types.gen";

export type UserInterface = UserPublic;
export type UserBodyInterface = UserToUpdate;

/** Registration form values; captcha is sent separately. */
export type UserToRegisterInterface = Omit<UserToRegister, "captcha_token">;
