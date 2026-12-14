"""Per-style light for photo relighting. Request tokens override these defaults.

Keep in sync with the banner themes in packages/templates/src/themes (background colours).
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Direction = Literal["left", "right", "top", "front"]


class LightTokens(BaseModel):
    #: Style background, used for the light plate and the profile-photo backdrop.
    bg_from: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    bg_to: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    #: Colour of the key light / glow.
    glow: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    #: Where the key light comes from, relative to the viewer.
    direction: Direction
    #: Rim light colour and strength (0–1). Rim sits on the side facing the light.
    rim: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    rim_strength: float = Field(ge=0, le=1)
    #: 0–1: how much of IC-Light's lighting is transferred onto the original photo.
    relight_strength: float = Field(ge=0, le=1, default=0.75)
    #: Words added to the IC-Light prompt.
    mood: str


STYLE_LIGHTS: dict[str, LightTokens] = {
    "midnight-glow": LightTokens(
        bg_from="#02041a", bg_to="#0a1a6e", glow="#2e55ff", direction="right",
        rim="#8fb0ff", rim_strength=0.55, relight_strength=0.7,
        mood="cool blue rim light, deep navy studio, cinematic soft key light",
    ),
    "ember-noir": LightTokens(
        bg_from="#0a0503", bg_to="#2a0f04", glow="#ff6a1a", direction="right",
        rim="#ffa25a", rim_strength=0.6, relight_strength=0.75,
        mood="warm orange light from the right, dark moody studio, cinematic",
    ),
    "gold-prestige": LightTokens(
        bg_from="#0b0906", bg_to="#2a2110", glow="#e8b04a", direction="top",
        rim="#f3d08a", rim_strength=0.45, relight_strength=0.65,
        mood="warm golden key light from above, luxury dark studio",
    ),
}


def resolve_tokens(style: str, override: dict | None) -> LightTokens:
    base = STYLE_LIGHTS.get(style, STYLE_LIGHTS["midnight-glow"])
    if not override:
        return base
    return LightTokens.model_validate({**base.model_dump(), **override})  # validates overrides
