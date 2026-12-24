import aiohttp
import bcrypt

from project.config import Environment, config, environment


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


async def verify_captcha_token(captcha_token: str) -> bool:
    if config.captcha_secret is None:
        # Local/CI can skip captcha. Production must fail closed when unset.
        return environment is not Environment.PRODUCTION

    payload = {"response": captcha_token, "secret": config.captcha_secret}

    async with aiohttp.ClientSession() as session:
        async with session.post("https://api.hcaptcha.com/siteverify", data=payload) as resp:
            response_json = await resp.json()
            return bool(response_json["success"])
