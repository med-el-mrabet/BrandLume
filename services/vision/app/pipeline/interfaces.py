"""Model-step interfaces. Each heavy step is a Protocol so backends are swappable
(Replicate today; Modal or self-hosted later) without touching the pipeline."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, Protocol

from PIL import Image


class BackgroundRemover(Protocol):
    def remove(self, image: Image.Image) -> Image.Image:
        """RGB in → RGBA cutout out (same size), with clean, decontaminated edges."""
        ...


class Upscaler(Protocol):
    def upscale(self, image: Image.Image, scale: int) -> Image.Image:
        """RGB in → RGB out at `scale`× size."""
        ...


class FaceRestorer(Protocol):
    def restore(self, image: Image.Image) -> Image.Image:
        """RGB in → RGB out, same size, faces restored."""
        ...


@dataclass(frozen=True)
class RelightRequest:
    subject: Image.Image  # RGB, subject on neutral grey
    light_plate: Image.Image  # RGB, the style's light as an image (same size)
    prompt: str
    source: Literal["Left Light", "Right Light", "Top Light", "Use Background Image"]
    seed: int = 12345


class Relighter(Protocol):
    def relight(self, req: RelightRequest) -> Image.Image:
        """Returns RGB, same size as req.subject."""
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
    if kind == "replicate":
        from .replicate_backends import replicate_backends

        return replicate_backends()
    raise ValueError(f"unknown VISION_BACKEND {kind!r}")
