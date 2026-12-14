"""Model-step interfaces. Each step is a Protocol so backends are swappable (local on-device
models today; GPU or paid models later) without touching the pipeline."""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

from PIL import Image

if TYPE_CHECKING:
    from ..styles import LightTokens


class BackgroundRemover(Protocol):
    def remove(self, image: Image.Image) -> Image.Image:
        """RGB in → RGBA cutout out (same size)."""
        ...


class Upscaler(Protocol):
    def upscale(self, image: Image.Image, scale: int) -> Image.Image:
        """RGB in → RGB out at `scale`× size."""
        ...


class FaceRestorer(Protocol):
    def restore(self, image: Image.Image) -> Image.Image:
        """RGB in → RGB out, same size, the main face restored (identity preserved)."""
        ...


class Relighter(Protocol):
    def relight(self, cutout: Image.Image, tokens: LightTokens) -> Image.Image:
        """Aligned RGBA cutout in → RGBA out, lit by the style's light. Must not alter facial
        geometry or identity; alpha is unchanged."""
        ...


@dataclass
class Backends:
    name: str
    remover: BackgroundRemover
    upscaler: Upscaler
    restorer: FaceRestorer
    relighter: Relighter


def make_backends(kind: str) -> Backends:
    if kind == "local":
        from .local_backends import local_backends

        return local_backends()
    raise ValueError(f"unknown VISION_BACKEND {kind!r} (available: local)")
