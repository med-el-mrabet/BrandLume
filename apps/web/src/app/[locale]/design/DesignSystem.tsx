"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Download, ImageOff, Monitor, Plus, RefreshCw, Shuffle, Smartphone, Sparkles, Trash2, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import {
  Dialog, DialogClose, DialogContent, DialogTrigger, Progress, Segmented, Slider, Switch, Tabs, TabsContent, TabsList, TabsTrigger, Tooltip,
} from "@/components/ui/primitives";
import { Badge, Callout, Card, EmptyState, Kbd, Skeleton, Swatch } from "@/components/ui/surfaces";
import { BrandSection } from "./BrandSection";

/**
 * Living reference of the app design system (internal page, English only).
 * Every component below is the real one used by the product screens.
 */
const TOKENS: { name: string; v: string; note: string }[] = [
  { name: "bg", v: "--bg", note: "Canvas" },
  { name: "panel", v: "--panel", note: "Panels, cards" },
  { name: "elevated", v: "--elevated", note: "Popovers, active tabs" },
  { name: "sunken", v: "--sunken", note: "Inputs, wells" },
  { name: "fg", v: "--fg", note: "Primary text" },
  { name: "muted", v: "--muted", note: "Secondary text" },
  { name: "subtle", v: "--subtle", note: "Hints (min. size 11px)" },
  { name: "accent", v: "--accent", note: "Primary action, focus" },
  { name: "accent-ink", v: "--accent-ink", note: "Accent as text" },
  { name: "success", v: "--success", note: "Passed checks" },
  { name: "warning", v: "--warning", note: "Soft warnings" },
  { name: "danger", v: "--danger", note: "Errors, destructive" },
];

function Section({ id, title, children, note }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="border-t border-line py-12 first:border-t-0 first:pt-0">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {note && <p className="text-xs text-subtle">{note}</p>}
      </div>
      {children}
    </section>
  );
}

const Row = ({ children }: { children: React.ReactNode }) => <div className="flex flex-wrap items-center gap-3">{children}</div>;

export function DesignSystem() {
  const [loading, setLoading] = useState(false);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [glow, setGlow] = useState([62]);
  const [zones, setZones] = useState(true);
  const [headline, setHeadline] = useState("Reliable data. Clear dashboards.");

  return (
    <div className="grid gap-12 lg:grid-cols-[180px_1fr]">
      <nav aria-label="Sections" className="hidden lg:block">
        <ul className="sticky top-24 flex flex-col gap-1 text-[13px]">
          {["brand", "colour", "type", "space", "buttons", "inputs", "controls", "surfaces", "states", "overlays", "motion"].map((s) => (
            <li key={s}><a href={`#${s}`} className="block rounded-md px-2 py-1 capitalize text-muted transition-colors hover:bg-hover hover:text-fg">{s}</a></li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0">
        <Section id="brand" title="Brand" note="BrandLume logo: exact artwork, never redrawn">
          <BrandSection />
        </Section>

        <Section id="colour" title="Colour" note="Toggle the theme in the header — every token flips.">
          <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 xl:grid-cols-4">
            {TOKENS.map((tk) => (
              <div key={tk.name} className="flex items-center gap-3">
                <span className="size-10 shrink-0 rounded-xl border border-line-strong" style={{ background: `var(${tk.v})` }} />
                <span className="min-w-0 leading-tight">
                  <span className="block font-mono text-xs">{tk.name}</span>
                  <span className="block truncate text-xs text-subtle">{tk.note}</span>
                </span>
              </div>
            ))}
          </div>
          <p className="mt-6 max-w-2xl text-sm text-muted">
            One UI accent, used rarely: the primary button of a view, focus rings and active states. Everything else is
            neutral so the user&apos;s banner is the only colourful thing on screen. Borders are 1px hairlines
            (<code className="font-mono text-xs">line</code> 8 % / <code className="font-mono text-xs">line-strong</code> 14 %), not shadows.
          </p>
        </Section>

        <Section id="type" title="Typography" note="Geist for UI · Instrument Serif italic for ONE accent word per title">
          <div className="flex flex-col gap-6">
            <div>
              <p className="mb-2 font-mono text-2xs text-subtle">display · 44–80 / 1.02 / −0.045em / 600</p>
              <p className="text-display font-semibold tracking-[-0.045em]">Your LinkedIn, <em className="accent-serif">redesigned</em>.</p>
            </div>
            <div>
              <p className="mb-2 font-mono text-2xs text-subtle">title · 32–48 / 1.08 / −0.035em / 600</p>
              <p className="text-title font-semibold tracking-[-0.035em]">Pick your <em className="accent-serif">look</em>.</p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <p className="mb-2 font-mono text-2xs text-subtle">heading · 18 / 600 / −0.01em</p>
                <p className="text-lg font-semibold tracking-tight">Export your kit</p>
              </div>
              <div>
                <p className="mb-2 font-mono text-2xs text-subtle">lede · 17 / 1.6 / muted</p>
                <p className="text-[17px] leading-relaxed text-muted">Every style is rendered live with your words.</p>
              </div>
              <div>
                <p className="mb-2 font-mono text-2xs text-subtle">body · 14 / 1.6</p>
                <p className="text-sm leading-relaxed">Text never hides behind your photo or the mobile crop.</p>
              </div>
              <div>
                <p className="mb-2 font-mono text-2xs text-subtle">eyebrow · 12 / caps / 0.14em / subtle</p>
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">How it works</p>
              </div>
            </div>
          </div>
        </Section>

        <Section id="space" title="Spacing & radii" note="8px grid · radii 8 / 10 / 12 / 16">
          <div className="flex flex-wrap items-end gap-4">
            {[4, 8, 12, 16, 24, 32, 48, 64].map((n) => (
              <div key={n} className="flex flex-col items-center gap-2">
                <span className="block rounded-[3px] bg-fg/25" style={{ width: n, height: n }} />
                <span className="font-mono text-2xs text-subtle">{n}</span>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-4">
            {[["rounded-sm", "8 · chips, kbd"], ["rounded-md", "10 · small buttons"], ["rounded-lg", "12 · buttons, inputs"], ["rounded-xl", "16 · cards, panels"]].map(([r, n]) => (
              <div key={r} className={`grid h-16 w-36 place-items-center border border-line-strong bg-panel text-center text-xs text-muted ${r}`}>{n}</div>
            ))}
          </div>
        </Section>

        <Section id="buttons" title="Buttons" note="One primary per view">
          <div className="flex flex-col gap-4">
            <Row>
              <Button variant="primary">Design my banner<ArrowRight /></Button>
              <Button>Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger"><Trash2 />Delete</Button>
              <Button variant="link">Link</Button>
            </Row>
            <Row>
              <Button variant="primary" size="lg">Large</Button>
              <Button variant="primary">Medium</Button>
              <Button variant="primary" size="sm">Small</Button>
              <Tooltip content="Shuffle light"><Button size="icon" aria-label="Shuffle light"><Shuffle /></Button></Tooltip>
              <Tooltip content="Add chip"><Button size="icon-sm" variant="ghost" aria-label="Add chip"><Plus /></Button></Tooltip>
            </Row>
            <Row>
              <Button variant="primary" loading={loading} onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1600); }}>
                <Download />Export kit
              </Button>
              <Button loading>Saving</Button>
              <Button variant="primary" disabled>Disabled</Button>
              <Button disabled>Disabled</Button>
            </Row>
          </div>
        </Section>

        <Section id="inputs" title="Inputs">
          <div className="grid max-w-3xl gap-6 sm:grid-cols-2">
            <Field label="Full name" hint="As it appears on your profile.">
              <Input placeholder="Alex Laurent" />
            </Field>
            <Field label="Job title" error="Tell us your role — it becomes the label above your headline.">
              <Input defaultValue="" placeholder="Senior Analytics Engineer" />
            </Field>
            <Field label="Headline" counter={{ value: headline.length, max: 48 }} hint="3–8 words, one accent word.">
              <Input value={headline} onChange={(e) => setHeadline(e.target.value)} />
            </Field>
            <Field label="Company" optional>
              <Input placeholder="Northwind" disabled />
            </Field>
            <Field label="What you do" hint="Two or three sentences. Plain words beat buzzwords." className="sm:col-span-2">
              <Textarea placeholder="I help logistics teams turn messy pipelines into numbers leadership trusts." />
            </Field>
          </div>
        </Section>

        <Section id="controls" title="Controls">
          <div className="grid max-w-3xl gap-8 sm:grid-cols-2">
            <div className="flex flex-col gap-3">
              <p className="text-xs text-subtle">Segmented</p>
              <Segmented label="Preview device" value={device} onValueChange={setDevice}
                options={[{ value: "desktop", label: "Desktop", icon: <Monitor /> }, { value: "mobile", label: "Mobile", icon: <Smartphone /> }]} />
            </div>
            <div className="flex flex-col gap-3">
              <p className="text-xs text-subtle">Switch</p>
              <label className="flex items-center gap-3 text-sm">
                <Switch checked={zones} onCheckedChange={setZones} /> Show safe zones
              </label>
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex justify-between text-xs"><span className="text-subtle">Slider</span><span className="tabular-nums text-muted">Glow {glow[0]}%</span></div>
              <Slider value={glow} onValueChange={setGlow} max={100} step={1} aria-label="Glow intensity" />
            </div>
            <div className="flex flex-col gap-3">
              <p className="text-xs text-subtle">Progress</p>
              <Progress value={64} label="Rendering variants" />
            </div>
            <div className="sm:col-span-2">
              <p className="mb-3 text-xs text-subtle">Tabs</p>
              <Tabs defaultValue="content">
                <TabsList>
                  <TabsTrigger value="content"><Type />Content</TabsTrigger>
                  <TabsTrigger value="style"><Sparkles />Style</TabsTrigger>
                  <TabsTrigger value="light"><Shuffle />Light</TabsTrigger>
                </TabsList>
                <TabsContent value="content" className="mt-4 text-sm text-muted">Headline, eyebrow, chips, stats, CTA.</TabsContent>
                <TabsContent value="style" className="mt-4 text-sm text-muted">Preset, colours, fonts, layout.</TabsContent>
                <TabsContent value="light" className="mt-4 text-sm text-muted">Seed shuffle, glow intensity.</TabsContent>
              </Tabs>
            </div>
          </div>
        </Section>

        <Section id="surfaces" title="Surfaces">
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="p-5">
              <p className="text-sm font-medium">Card</p>
              <p className="mt-1 text-sm text-muted">Panel + 1px hairline. No drop shadow.</p>
            </Card>
            <Card interactive className="p-5">
              <p className="text-sm font-medium">Interactive card</p>
              <p className="mt-1 text-sm text-muted">Hover lifts the border, not the card.</p>
            </Card>
            <Card className="p-5 shadow-pop">
              <p className="text-sm font-medium">Popover elevation</p>
              <p className="mt-1 text-sm text-muted">Only floating layers get a shadow.</p>
            </Card>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Badge>Neutral</Badge>
            <Badge tone="accent"><Sparkles />Recommended</Badge>
            <Badge tone="success">Passed · 9.2</Badge>
            <Badge tone="warning">In review</Badge>
            <Badge tone="danger">Failed</Badge>
            <Badge size="sm">Small</Badge>
            <span className="ms-4 inline-flex items-center gap-1.5 text-xs text-muted">Undo <Kbd>⌘</Kbd><Kbd>Z</Kbd></span>
          </div>
          <div className="mt-6 flex flex-wrap gap-6">
            <Swatch color="#0b6e4f" label="Base" />
            <Swatch color="#f2c14e" label="Accent" />
            <Swatch color="#0a1a6e" label="Deep" />
          </div>
        </Section>

        <Section id="states" title="States" note="Every screen ships loading, empty and error states">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-3">
              <p className="text-xs text-subtle">Loading — skeleton shaped like a banner card</p>
              <Card className="p-3">
                <Skeleton className="aspect-[4/1] w-full rounded-lg" />
                <div className="mt-3 flex items-center justify-between px-1">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
              </Card>
            </div>
            <div className="flex flex-col gap-3">
              <p className="text-xs text-subtle">Empty</p>
              <EmptyState className="py-10" icon={<ImageOff />} title="No designs yet"
                description="Your saved banners appear here, with a thumbnail of the latest version."
                action={<Button variant="primary" size="sm"><Plus />New design</Button>} />
            </div>
            <div className="flex flex-col gap-3 lg:col-span-2">
              <p className="text-xs text-subtle">Callouts</p>
              <Callout tone="info" title="Writing assistant offline">Headline ideas are unavailable right now, so we used your own words. Try “Regenerate” in a moment.</Callout>
              <Callout tone="success" title="All checks passed">Readable on desktop and mobile, nothing behind your photo.</Callout>
              <Callout tone="warning" title="Text enters the photo zone" action={<Button size="sm">Fix it</Button>}>Chip “Snowflake” is hidden on mobile.</Callout>
              <Callout tone="danger" title="We couldn't process this photo" action={<Button size="sm"><RefreshCw />Try again</Button>}>
                The background removal stopped unexpectedly. Your other steps are saved.
              </Callout>
            </div>
          </div>
        </Section>

        <Section id="overlays" title="Overlays & feedback">
          <Row>
            <Dialog>
              <DialogTrigger asChild><Button>Open dialog</Button></DialogTrigger>
              <DialogContent title="Delete this design?" description="“Analytics — v3” and its exports will be permanently deleted from your account.">
                <div className="flex justify-end gap-2">
                  <DialogClose asChild><Button variant="ghost">Cancel</Button></DialogClose>
                  <DialogClose asChild><Button variant="danger"><Trash2 />Delete</Button></DialogClose>
                </div>
              </DialogContent>
            </Dialog>
            <Button onClick={() => toast.success("Saved", { description: "All changes are saved to your account." })}>Success toast</Button>
            <Button onClick={() => toast.error("Export failed", { description: "The renderer didn't answer.", action: { label: "Try again", onClick: () => undefined } })}>Error toast</Button>
            <Button onClick={() => toast("Light shuffled", { action: { label: "Undo", onClick: () => undefined } })}>Toast with action</Button>
          </Row>
        </Section>

        <Section id="motion" title="Motion" note="prefers-reduced-motion → no movement">
          <ul className="grid gap-3 text-sm text-muted sm:grid-cols-3">
            <li><span className="font-mono text-xs text-fg">150ms</span> — hover, press, toggles</li>
            <li><span className="font-mono text-xs text-fg">200ms</span> — tabs, dialogs, accordions</li>
            <li><span className="font-mono text-xs text-fg">250ms</span> — page &amp; banner entrances (fade + 0.98→1 scale)</li>
          </ul>
          <p className="mt-3 text-sm text-muted">Easing <code className="font-mono text-xs">cubic-bezier(0.22, 1, 0.36, 1)</code> everywhere. No springs, no bounce.</p>
        </Section>
      </div>
    </div>
  );
}
