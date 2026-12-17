"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { useScrollAssembly } from "@/lib/motion-hooks";
import { IMAGES } from "@/content/images";
import { serviceByKey } from "@/content/services";
import { ServiceHead, InclusionList, ObjectTypeLine } from "./ServiceParts";
import type { Dictionary } from "@/content";

const META = serviceByKey("floor");

/**
 * 05 Floor coverings — MEDIUM motion. Triptych.
 *
 * Floors are the service where the MACHINE is the argument: a scrubber-drier
 * and the right pad are the difference between a clean floor and a ruined one,
 * and one photograph cannot make that point. So three frames — the floor, the
 * machine, its working end — converge into a single aligned row as the reader
 * arrives. The outer two carry the site's signature displacement (left frame
 * from the left, right frame from the right); the centre one is already home,
 * which is what makes the other two read as arriving rather than the whole row
 * sliding.
 *
 * The equipment frames reuse the homepage's equipment slots. Three services
 * sharing one photograph would be obvious; two sections sharing a photograph
 * OF THE SAME MACHINE is simply the same machine.
 */
export function ServiceFloor({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const s = t.servicesPage.services.floor;

  useScrollAssembly(root, { start: "top 76%", stagger: 0.1 });

  return (
    <section
      ref={root}
      id={META.anchor}
      data-service={META.key}
      className="section-y bg-mist [overflow-x:clip]"
    >
      <div className="shell">
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-20">
          <ServiceHead
            meta={META}
            short={s.short}
            title={s.title}
            summary={s.summary}
            description={s.description}
            className="lg:max-w-[54%]"
          />

          <ObjectTypeLine
            label={t.contact.fields.objectType}
            items={s.objectTypes}
            className="mt-10 lg:mt-0 lg:w-[32%] lg:shrink-0"
          />
        </div>

        {/* Three frames, one row. Different aspect ratios on purpose — three
            identical rectangles is a card grid with the borders removed. */}
        <div className="mt-14 grid grid-cols-2 items-center gap-4 md:mt-20 md:grid-cols-12 md:gap-6">
          <Frame
            slot={IMAGES.equipmentDetail}
            alt={t.alt[IMAGES.equipmentDetail.id]}
            pending={t.media.pending}
            assemble="left"
            order={0}
            className="col-span-1 aspect-[3/4] md:col-span-3"
            sizes="(max-width: 768px) 50vw, 24vw"
          />
          <Frame
            slot={META.image}
            alt={t.alt[META.image.id]}
            pending={t.media.pending}
            assemble="up"
            order={1}
            className="col-span-2 aspect-[16/10] md:col-span-6 md:aspect-[4/3]"
            sizes="(max-width: 768px) 100vw, 48vw"
          />
          <Frame
            slot={IMAGES.equipmentMain}
            alt={t.alt[IMAGES.equipmentMain.id]}
            pending={t.media.pending}
            assemble="right"
            order={2}
            className="col-span-1 aspect-[3/4] md:col-span-3"
            sizes="(max-width: 768px) 50vw, 24vw"
          />
        </div>

        <Reveal variant="up" stagger={0.05} className="mt-14 md:mt-16">
          <InclusionList items={s.inclusions} columns={2} className="max-w-4xl" />
        </Reveal>
      </div>
    </section>
  );
}

function Frame({
  slot,
  alt,
  pending,
  assemble,
  order,
  className,
  sizes,
}: {
  slot: (typeof IMAGES)[keyof typeof IMAGES];
  alt: string;
  pending: string;
  assemble: "left" | "right" | "up";
  order: number;
  className: string;
  sizes: string;
}) {
  return (
    <div
      data-assemble={assemble}
      data-assemble-d={assemble === "up" ? "40" : "90"}
      data-assemble-i={order}
      className={`overflow-hidden rounded-[18px] ${className}`}
    >
      <Figure slot={slot} alt={alt} pendingLabel={pending} sizes={sizes} className="h-full w-full" />
    </div>
  );
}
