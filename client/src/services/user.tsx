import type {
  UserBodyInterface,
  UserPublicResponse,
  UserToRegisterInterface,
} from '../interfaces/user';
import type { DemoUserToRegister, GoogleUserToRegister, UserPasswordToUpdate, UserToRegister } from '../openapi/types.gen';
import { createAxios, handleRequestError } from './adapter';

export async function getCurrentUser() {
  try {
    const axiosInstance = await createAxios();
    return await axiosInstance.get<UserPublicResponse>('users/me');
  } catch {
    // Profile page falls back to Firebase / empty placeholders.
    return null;
  }
}

export async function updateUser(user_id: number, user: UserBodyInterface) {
  try {
    const axiosInstance = await createAxios();
    return await axiosInstance.put<UserPublicResponse>(`users/${user_id}`, user);
  } catch (error: any) {
    return handleRequestError(error);
  }
}

export async function updatePassword(user_id: number, password: string) {
  try {
    const axiosInstance = await createAxios();
    const body: UserPasswordToUpdate = { password };
    return await axiosInstance.put(`users/${user_id}/password`, body);
  } catch (error: any) {
    return handleRequestError(error);
  }
}

export async function registerUserDb(user: UserToRegisterInterface, captchaToken: string | null) {
  const axiosInstance = await createAxios();
  const body: UserToRegister = {
    email: user.email,
    name: user.name,
    password: user.password,
    country: user.country,
    captcha_token: captchaToken ?? '',
  };
  return axiosInstance.post('users/register', body);
}

export async function registerGoogleUser(country: string) {
  const axiosInstance = await createAxios();
  const body: GoogleUserToRegister = { country };
  return axiosInstance.post('users/register_google', body);
}

export async function registerDemoUser(captchaToken: string | null) {
  try {
    const axiosInstance = await createAxios();
    const body: DemoUserToRegister = { captcha_token: captchaToken ?? '' };
    return await axiosInstance.post('users/register_demo', body);
  } catch (error: any) {
    return handleRequestError(error);
  }
}
