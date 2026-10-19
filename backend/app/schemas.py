"""Hợp đồng API (request/response). JSON trả về dùng camelCase để khớp frontend TypeScript."""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

IssuerTypeName = Literal["Education", "Enterprise"]
CredentialTypeName = Literal["Degree", "Certificate", "WorkExperience"]
CredentialStatusName = Literal["NotFound", "Valid", "Revoked", "Expired"]

# Thứ tự phải khớp enum trong CredentialRegistry.sol
ISSUER_TYPES: tuple[IssuerTypeName, ...] = ("Education", "Enterprise")
CREDENTIAL_TYPES: tuple[CredentialTypeName, ...] = ("Degree", "Certificate", "WorkExperience")
CREDENTIAL_STATUSES: tuple[CredentialStatusName, ...] = ("NotFound", "Valid", "Revoked", "Expired")


class ApiModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, validate_by_name=True, serialize_by_alias=True)


class HealthResponse(ApiModel):
    status: Literal["ok"] = "ok"
    chain_id: int
    rpc_connected: bool
    contracts: dict[str, Any] | None = Field(description="Địa chỉ hợp đồng theo deployments.json, null nếu chưa deploy")


class UploadResponse(ApiModel):
    cid: str
    size: int
    sha256: str = Field(description="SHA-256 (hex 0x…) của đúng byte đã upload")
    gateway_url: str


class JsonUploadRequest(ApiModel):
    name: str = Field(min_length=1, max_length=120)
    content: dict[str, Any]


class IssuerOut(ApiModel):
    address: str
    name: str
    issuer_type: IssuerTypeName
    website: str
    active: bool
    registered_at: datetime | None


class CredentialOut(ApiModel):
    id: int
    credential_no: str
    title: str
    credential_type: CredentialTypeName
    issuer: str
    holder: str
    issued_at: datetime
    expires_at: datetime | None
    revoked: bool
    revoked_at: datetime | None
    revocation_reason: str
    citizen_id_hash: str
    gpa_hash: str
    document_hash: str
    document_cid: str
    transcript_cid: str
    metadata_cid: str


class VerificationOut(ApiModel):
    credential_no: str
    is_valid: bool
    status: CredentialStatusName
    credential: CredentialOut | None
    issuer: IssuerOut | None
    issuer_trusted: bool | None = Field(description="Đơn vị cấp còn là issuer tin cậy tại thời điểm kiểm tra")
    chain_id: int
    block_number: int
    checked_at: datetime


class OwnershipOut(ApiModel):
    holder: str
    token_id: int
    owns: bool
