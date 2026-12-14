"""Per-style photo light. Defaults come from packages/templates/src/themes/photo-light.json
(the single source of truth shared with the TS themes); request tokens override them."""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from .config import REPO_ROOT

PHOTO_LIGHT_JSON = REPO_ROOT / "packages" / "templates" / "src" / "themes" / "photo-light.json"
Direction = Literal["left", "right", "top", "front"]
HEX = r"^#[0-9a-fA-F]{6}$"


class LightTokens(BaseModel):
    """Accepts camelCase (JSON / TS) or snake_case keys."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")

    bg_from: str = Field(pattern=HEX)  # style background (profile photo backdrop)
    bg_to: str = Field(pattern=HEX)
    glow: str = Field(pattern=HEX)  # key light / colour wash colour
    rim: str = Field(pattern=HEX)  # rim light colour
    direction: Direction  # where the key light comes from (viewer's perspective)
    neutralize: float = Field(ge=0, le=1)  # remove the photo's own colour cast
    grade: float = Field(ge=0, le=1)  # split-tone toward the theme
    key: float = Field(ge=0, le=1)  # directional key light (bright side vs shadow side)
    wash: float = Field(ge=0, le=1)  # coloured light spill on the light side
    rim_strength: float = Field(ge=0, le=1)
    shadow: float = Field(ge=0, le=1)  # theme-tinted shade on the far side


@lru_cache(maxsize=1)
def style_lights() -> dict[str, LightTokens]:
    raw = json.loads(PHOTO_LIGHT_JSON.read_text())
    return {k: LightTokens.model_validate(v) for k, v in raw.items() if not k.startswith("$")}


def resolve_tokens(style: str, override: dict | None) -> LightTokens:
    lights = style_lights()
    base = lights.get(style, lights["midnight-glow"])
    if not override:
        return base
    return LightTokens.model_validate({**base.model_dump(by_alias=True), **override})
