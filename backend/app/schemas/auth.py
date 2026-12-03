import uuid
from datetime import date
from typing import Annotated, Literal

from pydantic import AliasChoices, BaseModel, ConfigDict, EmailStr, Field, StringConstraints

from app.models.user import Role

DisplayName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Password = Annotated[str, Field(min_length=1, max_length=256)]  # strength is checked in the service
Token = Annotated[str, Field(min_length=10, max_length=200)]


Gender = Literal["female", "male", "other", "prefer_not_to_say"]
Country = Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z]{2}$")]
Place = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class ProfileFields(BaseModel):
    """What we ask everyone at sign-up. Age rules and consent are checked in the service."""

    date_of_birth: date
    gender: Gender
    country: Country  # ISO 3166-1 alpha-2, e.g. "NG"
    region: Place  # state / province
    city: Place | None = None
    accepted_terms: bool  # Terms and Privacy; must be true
    guardian_consent: bool = False  # required when the person is under 18
    marketing_emails: bool = False  # optional tick-box; never required


class RegisterRequest(ProfileFields):
    email: EmailStr
    password: Password
    display_name: DisplayName


class GoogleLoginRequest(BaseModel):
    credential: Annotated[str, Field(min_length=20, max_length=4096)]  # Google ID token


class GoogleCompleteRequest(ProfileFields):
    display_name: DisplayName


class GooglePending(BaseModel):
    """Who Google said they are, while they finish creating their account."""

    email: str
    name: str


class GoogleLoginResponse(BaseModel):
    status: Literal["signed_in", "needs_registration"]
    user: "UserRead | None" = None
    email: str | None = None
    name: str | None = None


class LoginRequest(BaseModel):
    """`identifier` is an email, or a login ID for institution seats. `email` is still accepted."""

    model_config = ConfigDict(populate_by_name=True)

    identifier: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=3, max_length=320)
    ] = Field(validation_alias=AliasChoices("identifier", "email"))
    password: Password
    # Two-factor code (or a recovery code), once the account has two-factor sign-in on.
    otp: Annotated[str, StringConstraints(strip_whitespace=True, max_length=32)] | None = None


class VerifyEmailRequest(BaseModel):
    token: Token


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: Token
    new_password: Password


Otp = Annotated[str, StringConstraints(strip_whitespace=True, max_length=32)]


class ChangePasswordRequest(BaseModel):
    current_password: Password
    new_password: Password
    otp: Otp | None = None  # needed when two-factor is on


class UpdateProfileRequest(BaseModel):
    display_name: DisplayName


class UpdatePreferencesRequest(BaseModel):
    reminder_emails: bool | None = None
    marketing_emails: bool | None = None


class DeactivateRequest(BaseModel):
    password: Password
    otp: Otp | None = None  # needed when two-factor is on


class MessageResponse(BaseModel):
    message: str


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str | None
    login_id: str | None = None
    display_name: str
    roles: list[Role]
    email_verified: bool
    reminder_emails: bool = True
    marketing_emails: bool = False
    two_factor_enabled: bool = False
    # An administrator on a site that requires two-factor, who has not turned it on yet.
    two_factor_setup_needed: bool = False
    institution_role: Literal["owner", "seat"] | None = None


GoogleLoginResponse.model_rebuild()
