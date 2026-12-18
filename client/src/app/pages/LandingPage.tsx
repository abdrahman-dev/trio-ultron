import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardList,
  Search,
  Target,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../features/auth/AuthContext";
import { CodeforcesDemo } from "../../features/landing/CodeforcesDemo";
import { ProblemGraphLab } from "../../features/landing/GraphCanvas";
import { StepsTrack } from "../../features/landing/StepsTrack";
import { TeamBuilderDemo } from "../../features/landing/TeamBuilderDemo";
import { TrioMark, TrioMark3D, TrioMarkDefinitions } from "../../features/landing/TrioMark";
import { PRODUCT_NAME } from "../../lib/product";
import "../../features/landing/landing.css";

type HeroVector = "x" | "y" | "sep";

function HeroMark() {
  const artRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const art = artRef.current;
    const hero = art?.closest<HTMLElement>(".hero");
    if (!art || !hero) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const target: Record<HeroVector, number> = { x: 0, y: 0, sep: 0 };
    const current: Record<HeroVector, number> = { x: 0, y: 0, sep: 0 };
    let frame = 0;

    const apply = () => {
      art.style.setProperty("--px", current.x.toFixed(4));
      art.style.setProperty("--py", current.y.toFixed(4));
      art.style.setProperty("--sep", current.sep.toFixed(4));
    };

    const tick = () => {
      frame = 0;
      let moving = false;
      (Object.keys(target) as HeroVector[]).forEach((key) => {
        const delta = target[key] - current[key];
        if (Math.abs(delta) < 0.0008) {
          current[key] = target[key];
        } else {
          current[key] += delta * 0.13;
          moving = true;
        }
      });
      apply();
      if (moving) frame = window.requestAnimationFrame(tick);
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const heroRect = hero.getBoundingClientRect();
      const artRect = art.getBoundingClientRect();
      target.x = Math.max(-1, Math.min(1, ((event.clientX - heroRect.left) / heroRect.width) * 2 - 1));
      target.y = Math.max(-1, Math.min(1, ((event.clientY - heroRect.top) / heroRect.height) * 2 - 1));
      target.sep =
        event.clientX >= artRect.left &&
        event.clientX <= artRect.right &&
        event.clientY >= artRect.top &&
        event.clientY <= artRect.bottom
          ? 1
          : 0;
      schedule();
    };

    const onPointerLeave = () => {
      target.x = 0;
      target.y = 0;
      target.sep = 0;
      schedule();
    };

    hero.addEventListener("pointermove", onPointerMove);
    hero.addEventListener("pointerleave", onPointerLeave);
    return () => {
      hero.removeEventListener("pointermove", onPointerMove);
      hero.removeEventListener("pointerleave", onPointerLeave);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="hero-art" ref={artRef}>
      <div className="hero-art-glow" aria-hidden="true" />
      <div className="hero-art-float">
        <div className="hero-art-tilt">
          <TrioMark3D variant="hero" />
        </div>
      </div>
    </div>
  );
}

function useFloatingHeader() {
  const [floating, setFloating] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setFloating(window.scrollY > 24);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return floating;
}

function useScrollReveal() {
  useEffect(() => {
    const page = document.querySelector(".landing-page");
    if (!page) return;
    const elements = Array.from(page.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (elements.length === 0) return;

    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      elements.forEach((element) => element.classList.add("is-revealed"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);
}

export function LandingPage() {
  const { user } = useAuth();
  const primaryDestination = user ? "/dashboard" : "/register";
  const floatingHeader = useFloatingHeader();
  useScrollReveal();

  return (
    <div className="landing-page">
      <a href="#main-content" className="landing-skip">
        Skip to content
      </a>
      <TrioMarkDefinitions />

      <header className={`site-header${floatingHeader ? " is-floating" : ""}`}>
        <div className="header-inner">
          <Link className="brand" to="/" aria-label={`${PRODUCT_NAME} home`}>
            <TrioMark />
            {PRODUCT_NAME}
          </Link>
          <nav className="main-nav" aria-label="Landing navigation">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#try">Live demo</a>
            <a href="#lab">Graph lab</a>
            <a href="#team-builder">Team Builder</a>
          </nav>
          <div className="header-actions">
            {user ? (
              <Link className="button button-primary" to="/dashboard">
                Open dashboard
                <ArrowRight aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link className="button button-ghost" to="/login">
                  Log in
                </Link>
                <Link className="button button-primary" to="/register">
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="landing-main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="shell hero-inner">
            <div className="hero-copy">
              <h1 id="hero-title">
                Built for the grind.
                <br />
                <span className="headline-accent">Made for your team.</span>
              </h1>
              <p className="hero-description">
                Turn your Codeforces journey into focused practice, real progress, and teammates
                who have your back.
              </p>
              <div className="hero-actions">
                <Link className="button button-primary" to={primaryDestination}>
                  {user ? "Open dashboard" : "Start training"}
                  <ArrowRight aria-hidden="true" />
                </Link>
                <a className="button button-ghost" href="#how-it-works">
                  See how it works
                </a>
              </div>
              <p className="hero-note">
                <CheckCircle2 aria-hidden="true" />
                Built for BATU ICPC students and coaches
              </p>
            </div>
            <HeroMark />
          </div>
        </section>

        <div className="value-strip">
          <div className="shell value-strip-inner">
            <div className="value-item">
              <BarChart3 aria-hidden="true" />
              Real Codeforces insights
            </div>
            <div className="value-item">
              <Target aria-hidden="true" />
              Practice with a clear reason
            </div>
            <div className="value-item">
              <Users aria-hidden="true" />
              Teams built to complement
            </div>
          </div>
        </div>

        <section className="section" id="why" aria-labelledby="why-title">
          <div className="shell">
            <div className="section-heading" data-reveal>
              <h2 id="why-title">
                ICPC preparation is scattered.
                <br />
                <span className="heading-accent">{PRODUCT_NAME} puts it in one place.</span>
              </h2>
            </div>
            <div className="why-grid" data-reveal>
              <div className="why-head">Today</div>
              <div className="why-head with">With {PRODUCT_NAME}</div>
              <div className="why-cell">
                Codeforces shows what you solved, not what to solve next.
              </div>
              <div className="why-cell with">
                <strong>Topic insights and recommended problems</strong>
                <span>Your weak areas become your next practice list.</span>
              </div>
              <div className="why-cell">Coaches track plans in chats and spreadsheets.</div>
              <div className="why-cell with">
                <strong>Weekly plans with progress per student</strong>
                <span>Assign tasks and see who is on track.</span>
              </div>
              <div className="why-cell">Teams form by friendship, not by skill coverage.</div>
              <div className="why-cell with">
                <strong>Teams built to complement</strong>
                <span>Compare coverage, overlap and rating balance before you register.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="features" aria-labelledby="features-title">
          <div className="shell">
            <div className="section-heading" data-reveal>
              <h2 id="features-title">
                Everything your training needs.
                <br />
                <span className="heading-accent">Nothing it doesn’t.</span>
              </h2>
              <p>
                From your latest submission to your next teammate, {PRODUCT_NAME} keeps the whole
                journey connected.
              </p>
            </div>

            <div className="feature-stack">
              <article className="feature-lead" data-reveal>
                <div className="feature-lead-copy">
                  <div className="feature-icon">
                    <BarChart3 aria-hidden="true" />
                  </div>
                  <h3>Analytics</h3>
                  <p>
                    Track solved and attempted topics, spot weak areas, and know exactly what to
                    practice next.
                  </p>
                </div>
                <div className="mini-preview feature-lead-preview">
                  <div className="mini-label">
                    <span>Graphs</span>
                    <span>72%</span>
                  </div>
                  <div className="mini-track" aria-hidden="true">
                    <div className="mini-fill" style={{ width: "72%" }} />
                  </div>
                  <div className="mini-label">
                    <span>Dynamic programming</span>
                    <span>41%</span>
                  </div>
                  <div className="mini-track" aria-hidden="true">
                    <div className="mini-fill" style={{ width: "41%" }} />
                  </div>
                  <div className="mini-label">
                    <span>Greedy</span>
                    <span>28%</span>
                  </div>
                  <div className="mini-track" aria-hidden="true">
                    <div className="mini-fill" style={{ width: "28%" }} />
                  </div>
                </div>
              </article>

              <div className="feature-list">
                <article className="feature-row" data-reveal>
                  <div className="feature-row-copy">
                    <div className="feature-icon">
                      <Search aria-hidden="true" />
                    </div>
                    <div>
                      <h3>Problem Hub</h3>
                      <p>
                        Find the right problems by topic and rating, with recommendations based on
                        your weaknesses.
                      </p>
                    </div>
                  </div>
                  <div className="mini-preview feature-row-preview">
                    <div className="problem-pill">
                      <strong>1700A</strong>
                      <span>Carousel</span>
                      <span className="rating">800</span>
                    </div>
                    <div className="problem-pill">
                      <strong>4A</strong>
                      <span>Watermelon</span>
                      <span className="rating">800</span>
                    </div>
                    <div className="problem-pill">
                      <strong>71A</strong>
                      <span>Way Too Long</span>
                      <span className="rating">800</span>
                    </div>
                  </div>
                </article>

                <article className="feature-row" data-reveal>
                  <div className="feature-row-copy">
                    <div className="feature-icon">
                      <ClipboardList aria-hidden="true" />
                    </div>
                    <div>
                      <h3>Coach Workspace</h3>
                      <p>
                        Assign meaningful plans, follow each student’s progress, and keep training
                        moving forward.
                      </p>
                    </div>
                  </div>
                  <div className="mini-preview feature-row-preview">
                    <div className="task-line done">
                      <i aria-hidden="true">
                        <Check size={9} strokeWidth={3} />
                      </i>
                      Week 1 · Watermelon
                    </div>
                    <div className="task-line done">
                      <i aria-hidden="true">
                        <Check size={9} strokeWidth={3} />
                      </i>
                      Week 1 · Way Too Long
                    </div>
                    <div className="task-line">
                      <i aria-hidden="true" />
                      Week 2 · Graph basics
                    </div>
                  </div>
                </article>

                <article className="feature-row" data-reveal>
                  <div className="feature-row-copy">
                    <div className="feature-icon">
                      <Users aria-hidden="true" />
                    </div>
                    <div>
                      <h3>Team Builder</h3>
                      <p>
                        Bring three complementary skill profiles together and understand what makes
                        the team work.
                      </p>
                    </div>
                  </div>
                  <div className="mini-preview feature-row-preview mini-team">
                    <TrioMark className="mini-team-mark" />
                    <div className="mini-score">
                      <strong>54.8</strong>
                      <span>balanced team score</span>
                    </div>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="how-it-works" aria-labelledby="steps-title">
          <div className="shell">
            <div className="section-heading" data-reveal>
              <h2 id="steps-title">
                From individual progress
                <br />
                <span className="heading-accent">to collective strength.</span>
              </h2>
            </div>
            <div data-reveal>
              <StepsTrack />
            </div>
          </div>
        </section>

        <section className="section section-surface" id="try" aria-labelledby="try-title">
          <div className="shell">
            <div className="section-heading" data-reveal>
              <h2 id="try-title">
                Enter a handle.
                <br />
                <span className="heading-accent">See the profile.</span>
              </h2>
              <p>
                {PRODUCT_NAME} reads public submissions and groups solved problems by topic. Try
                your own handle or any public one.
              </p>
            </div>
            <div data-reveal>
              <CodeforcesDemo />
            </div>
          </div>
        </section>

        <section className="section" id="lab" aria-labelledby="lab-title">
          <ProblemGraphLab />
        </section>

        <section className="section team-story" id="team-builder" aria-labelledby="team-story-title">
          <div className="shell">
            <div className="section-heading team-story-heading" data-reveal>
              <h2 id="team-story-title">
                Your differences are
                <br />
                <span className="heading-accent">the team’s advantage.</span>
              </h2>
              <p>
                Choose three complementary profiles and watch separate strengths become one balanced
                team.
              </p>
              <div className="team-points">
                <span>Topic coverage</span>
                <span>Skill overlap</span>
                <span>Rating balance</span>
              </div>
            </div>
            <div data-reveal>
              <TeamBuilderDemo />
            </div>
          </div>
        </section>

        <section className="final-cta" aria-labelledby="final-cta-title">
          <div className="final-cta-mark" aria-hidden="true">
            <TrioMark />
          </div>
          <div className="shell final-cta-inner" data-reveal>
            <h2 id="final-cta-title">
              Train better. <span className="heading-accent">Together.</span>
            </h2>
            <p>Bring your Codeforces profile, your goals, and your future teammates.</p>
            <div className="hero-actions">
              <Link className="button button-primary" to={primaryDestination}>
                {user ? "Open your dashboard" : "Create your account"}
                <ArrowRight aria-hidden="true" />
              </Link>
              <a className="button button-ghost" href="#try">
                Try it with your handle
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="shell footer-inner">
          <div className="footer-brand">
            <Link className="brand" to="/">
              <TrioMark />
              {PRODUCT_NAME}
            </Link>
            <span>Built for BATU ICPC students and coaches.</span>
          </div>
          <div className="footer-meta">Hackathon project · BATU ICPC</div>
        </div>
      </footer>
    </div>
  );
}
