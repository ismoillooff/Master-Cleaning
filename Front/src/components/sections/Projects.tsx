import { SectionHead } from "@/components/ui/SectionHead";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { IMAGES } from "@/content/images";
import { cx } from "@/lib/cx";
import type { ProjectView } from "@/lib/public/view";
import type { Dictionary } from "@/content";

/**
 * Case studies.
 *
 * Renders nothing while the admin has published no projects, and that is a
 * legitimate state rather than a broken one: real areas, durations and team
 * sizes are the strongest proof this site can offer, and inventing them would
 * be a fabricated trust signal — the one thing a B2B services site cannot
 * afford to be caught doing.
 *
 * The layout is complete and waiting. Publish a project in the panel — area,
 * duration and team are each optional and are simply omitted when absent — and
 * the section appears, alternating side by side down the page (§34).
 */
export function Projects({ t, projects }: { t: Dictionary; projects: ProjectView[] }) {
  if (projects.length === 0) return null;

  return (
    <section id="loyihalar" className="section-y bg-mist [overflow-x:clip]">
      <div className="shell">
        <SectionHead
          index={t.projects.index}
          label={t.projects.label}
          lines={t.projects.heading}
          lead={t.projects.lead}
          align="between"
        />

        <div className="mt-16 md:mt-24">
          {projects.map((project, i) => {
            const fromRight = i % 2 === 1;
            const cells = [
              {
                label: t.projects.areaLabel,
                value: project.areaSqm ? `${project.areaSqm} m²` : "",
              },
              { label: t.projects.durationLabel, value: project.duration },
              {
                label: t.projects.teamLabel,
                value: project.teamSize ? String(project.teamSize) : "",
              },
            ].filter((cell) => Boolean(cell.value));

            return (
              <Reveal
                key={project.id}
                variant={fromRight ? "right" : "left"}
                className={cx(
                  "grid-12 gap-y-6 border-t border-rule-strong py-10 md:py-14",
                  i === projects.length - 1 && "border-b",
                )}
              >
                {/* The cover only takes a column when there is one. A project
                    with no photograph keeps the original text-only rhythm
                    rather than leaving a hole where an image would go. */}
                {project.cover && (
                  <div
                    className={cx(
                      "col-span-12 md:col-span-5",
                      fromRight ? "lg:col-span-4 lg:col-start-8" : "lg:col-span-4 lg:col-start-2",
                    )}
                  >
                    <Figure
                      slot={IMAGES.svcGeneral}
                      cms={project.cover}
                      alt={project.title}
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="w-full rounded-[16px] aspect-[4/3]"
                    />
                  </div>
                )}

                <div
                  className={cx(
                    "col-span-12 flex flex-col justify-between gap-8 md:col-span-7",
                    project.cover
                      ? fromRight
                        ? "lg:col-span-5 lg:col-start-2"
                        : "lg:col-span-5 lg:col-start-6"
                      : fromRight
                        ? "lg:col-span-6 lg:col-start-2"
                        : "lg:col-span-6 lg:col-start-6",
                  )}
                >
                  <div>
                    <span className="t-label tnum text-muted">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h3 className="t-h3 mt-4">{project.title}</h3>
                    <p className="t-body mt-3">{project.summary || project.location}</p>
                  </div>

                  {cells.length > 0 && (
                    <dl className="grid grid-cols-3 gap-x-6 border-t border-rule pt-5">
                      {cells.map((cell) => (
                        <div key={cell.label}>
                          <dt className="t-label text-muted/70">{cell.label}</dt>
                          <dd className="tnum mt-2 text-[0.9375rem] font-medium tracking-[-0.015em] md:text-base">
                            {cell.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
