import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Layout from './Layout';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { projectsApi, studioApi } from '../api';
import { errorMessage } from '../api/client';
import { durationLabel, projectTypesLabel, relativeTime, statusClass } from '../lib/format';
import { CheckIcon, ExpandIcon } from './Icons';
import { CarouselFullscreen } from './CarouselViewer';
import TemplateSlide from './templates/TemplateSlide';
import ClosingSlide, { closingOn } from './ClosingSlide';
import ApprovalDialog from './ApprovalDialog';
import { SlideCanvas, brandLockup } from './ContentStudio';
import ExportSuccess from './ExportSuccess';
import Loader from './Loader';
import { DEFAULT_DESIGN, backgroundCss, brandGradient, brandKit } from '../lib/studioDesign';
import { download, exportProjectFiles, fileSlug, postSlide, scriptText } from '../lib/slideExport';

const ASSET_LABELS = {
  carousel: 'Carousel', reel: 'Reel', script: 'Video script', images: 'Images', post: 'Post', caption: 'Caption',
};
const BACKGROUND_REGENERATION_CREDITS = 2; // the backend's BACKGROUND_REGENERATION_CREDITS
const slug = (text) => fileSlug(text, 'project');

// How a slide or post is drawn: the project's studio design and brand, or the defaults
// (with the signed-in doctor's brand) until the workspace has loaded.
function drawingKit(studio, user) {
  return {
    design: studio?.design || DEFAULT_DESIGN,
    kit: brandKit(studio?.settings),
    brand: brandLockup(studio?.doctor || user || {}),
  };
}

const DESTINATIONS = [
  {
    value: 'instagram',
    label: 'Instagram',
    icon: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" /></>,
  },
  {
    value: 'facebook',
    label: 'Facebook',
    icon: <><path d="M14.5 8.5h2.2M14.5 8.5V7.2A2.2 2.2 0 0 1 16.7 5h1.3" /><path d="M14.5 8.5V21" /><path d="M11 12.5h6" /><rect x="3" y="3" width="18" height="18" rx="5" opacity=".35" /></>,
  },
];

const svgProps = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' };

// The carousel as it will export: the studio's own canvas with the saved design, each slide
// one panel of the whole (the background and shapes run on across them), then the closing
// slide. Full screen (or a click on a slide) opens it to swipe through like the real thing.
// Also the public review page's view of a carousel (its `studio` is the item's workspace).
export function DesignedSlides({ slides, studio, user }) {
  const { design, kit, brand } = drawingKit(studio, user);
  const [open, setOpen] = useState(null);
  const photos = Object.fromEntries(studio.background_images.map((img) => [img.id, img.url]));
  const layout = studio.template_layout;
  const backgroundUrl = (s) => (s.background_image ? photos[s.background_image.image_id] || null : null);
  // A designed template draws its own slides; a plain carousel uses the studio canvas.
  const closing = closingOn(design);
  const count = slides.length + (closing ? 1 : 0);
  const canvas = (i) => (i >= slides.length ? (
    <ClosingSlide doctor={studio.doctor || user || {}} design={design} kit={kit} layout={layout}
      last={{ slide: slides[slides.length - 1], index: slides.length - 1, count: slides.length, photoUrl: backgroundUrl(slides[slides.length - 1] || {}) }} />
  ) : layout ? (
    <TemplateSlide layout={layout} slide={slides[i]} index={i} count={slides.length} brand={brand} design={design} kit={kit}
      pictureUrl={photos[slides[i].template?.image?.image_id] || null} backgroundUrl={backgroundUrl(slides[i])} />
  ) : (
    <SlideCanvas slide={slides[i]} index={i} count={slides.length} design={design} kit={kit} brand={brand} readOnly
      backgroundUrl={backgroundUrl(slides[i])} />
  ));
  return (
    <>
      <div className="preview-head">
        <button type="button" className="btn btn-xs btn-secondary row gap-6" onClick={() => setOpen(0)}>
          <ExpandIcon width={14} height={14} strokeWidth={2} /> Full screen
        </button>
      </div>
      <div className="slide-preview-grid carousel-strip">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} role="button" tabIndex={0} className="slide-open"
            aria-label={i >= slides.length ? 'Open the closing slide full screen' : `Open slide ${i + 1} full screen`}
            onClick={() => setOpen(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen(i))}>
            {canvas(i)}
          </div>
        ))}
      </div>
      {open !== null && <CarouselFullscreen count={count} startIndex={open} renderSlide={canvas} onClose={() => setOpen(null)} />}
    </>
  );
}

// The single post: its words over its background picture, as it exports.
export function DesignedPost({ post, studio, user }) {
  const { design, kit, brand } = drawingKit(studio, user);
  return (
    <div className="slide-preview-grid">
      <SlideCanvas slide={postSlide(post)} index={0} design={design} kit={kit} brand={brand} readOnly kicker={false} backgroundUrl={post.urls[0]} />
    </div>
  );
}

// The carousel's background: AI pictures behind the slides, or the doctor's brand gradient.
// Going back to pictures shows the ones the slides had (free) when they were kept; only
// "Generate new background images" makes new ones.
export const hasSavedBackgrounds = (content) => (content?.saved_backgrounds || []).some(Boolean);

function CarouselBackgroundChoice({ content, studio, busy, onPick }) {
  const templated = Boolean(studio?.template_layout);
  const photos = content.slides.some((s) => s.background_image);
  // A designed template: its own look, a background image, or the brand colours. The
  // pictures inside its slides stay whichever is chosen.
  const mode = photos ? 'image' : templated && (studio?.design?.background?.kind || 'template') === 'template' ? 'template' : 'gradient';
  const saved = hasSavedBackgrounds(content);
  const gradient = brandGradient(studio?.settings?.brand_preferences);
  const options = [
    ...(templated ? [['template', 'Template design', 'The template as designed · free']] : []),
    ['image', saved ? (templated ? 'Background image' : 'Use images') : templated ? 'Generate background' : 'Generate images',
      saved ? (templated ? 'The background these slides had · free' : 'The pictures these slides had · free')
        : `AI picture${templated ? '' : 's'} behind the slides · ${BACKGROUND_REGENERATION_CREDITS} credits`],
    ['gradient', templated ? 'Use brand colours' : 'Use colour gradient', 'Your brand gradient from Settings · free'],
  ];
  return (
    <div className="mt-14">
      <span className="kicker">Carousel background</span>
      <div className={`${templated ? 'grid-3' : 'grid-2'} mt-8`} role="radiogroup" aria-label="Carousel background">
        {options.map(([value, label, sub]) => (
          <button key={value} type="button" role="radio" aria-checked={mode === value} disabled={busy}
            className={`toggle-tile ${mode === value ? 'on' : ''}`}
            onClick={() => mode !== value && onPick(value === 'image' && saved ? 'restore' : value)}>
            {value === 'gradient' && <span className="bg-choice-swatch" style={{ background: backgroundCss(gradient) }} />}
            {value === 'image' && <svg {...svgProps} width={20} height={20}><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg>}
            {value === 'template' && <svg {...svgProps} width={20} height={20}><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M3 9h18M9 21V9" /></svg>}
            <div>
              <div className="row-title" style={{ fontSize: 13.5 }}>{label}</div>
              <div className="row-sub" style={{ fontSize: 11.5 }}>{sub}</div>
            </div>
          </button>
        ))}
      </div>
      {mode === 'image' && (
        <button type="button" className="btn btn-tinted btn-block btn-md mt-8" disabled={busy} onClick={() => onPick('image')}>
          Generate new background images
        </button>
      )}
    </div>
  );
}

// When a script's last beat ends ("45-75s" -> 75), or null when it can't be read.
function scriptSeconds(beats) {
  const match = /(\d+(?:\.\d+)?)\s*s?\s*$/.exec(String(beats?.[beats.length - 1]?.t || ''));
  return match ? Math.round(Number(match[1])) : null;
}

// A reel or video script can be expanded: every line kept, a few sentences added.
const EXPANDABLE = ['reel', 'script'];

export function AssetBody({ asset, studio, user }) {
  const c = asset.content || {};
  if (asset.status !== 'ready') {
    return <Loader label="Generating…" />;
  }
  if (c.slides && studio) return <DesignedSlides slides={c.slides} studio={studio} user={user} />;
  if (asset.key === 'post' && c.urls?.length && c.heading) return <DesignedPost post={c} studio={studio} user={user} />;
  if (c.slides) {
    return (
      <div className="slides">
        {c.slides.map((s, i) => (
          <div key={i} className="slide">
            <span className="kicker" style={{ color: 'inherit', opacity: 0.7 }}>Slide {i + 1}</span>
            <div><div className="slide-head">{s.heading}</div><div className="slide-body">{s.body}</div></div>
          </div>
        ))}
      </div>
    );
  }
  if (c.urls) return <div className="image-grid">{c.urls.map((url) => <img key={url} src={url} alt="" />)}</div>;
  if (c.beats) {
    return (
      <>
        {asset.key === 'reel' && <p className="fine">A reel of about {scriptSeconds(c.beats) || 60} seconds.</p>}
        {c.beats.map((b, i) => (
          <div key={i} className="beat">
            <span className="beat-time">{b.t}</span>
            <div><span className="kicker">{b.label}</span><div className="beat-text">{b.text}</div></div>
          </div>
        ))}
      </>
    );
  }
  if (c.caption) {
    return (
      <>
        <p className="caption-text">{c.caption}</p>
      </>
    );
  }
  return <p className="fine mt-8">No preview available for this asset.</p>;
}

// Sending content to the doctor to approve by email is switched off for now: the doctor
// approves here (the review checkbox, then Approve & export).
const EMAIL_APPROVAL = false;

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [tab, setTab] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [destination, setDestination] = useState('instagram');
  // Studio design, brand and photos for drawing the carousel; null = plain text preview.
  const [studio, setStudio] = useState(null);
  const [exported, setExported] = useState(null);
  const [studioVersion, setStudioVersion] = useState(0);
  // The doctor approving in the app instead of by email shows the review checkbox and Approve.
  const [selfApprove, setSelfApprove] = useState(false);
  // The approval email dialog: null, 'send' or 'resend'.
  const [approvalDialog, setApprovalDialog] = useState(null);
  const location = useLocation();

  useEffect(() => {
    projectsApi.get(id)
      .then((p) => (p.draft_state ? navigate(`/create?draft=${p.id}`, { replace: true }) : setProject(p)))
      .catch((e) => setError(errorMessage(e)));
  }, [id, navigate]);

  const approvedStrategy = Boolean(project?.strategy_approved);
  const updatedAt = project?.updated_at;
  useEffect(() => {
    if (!approvedStrategy) return undefined;
    let live = true;
    studioApi.workspace(id).then((ws) => live && setStudio(ws)).catch(() => live && setStudio(null));
    return () => { live = false; };
  }, [id, approvedStrategy, updatedAt, studioVersion]);

  // Back from the studio: open the carousel so the saved design is what's on screen.
  // (Also the first tab picked below whenever there is one.)
  useEffect(() => {
    if (location.state?.studioLanguage) setTab('carousel');
  }, [location.state]);

  const run = async (key, call, success) => {
    setBusy(key);
    try {
      setProject(await call());
      if (success) toast(success);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  // Back to wherever the project was opened from; a page opened directly (a link, a reload
  // with no history) falls back to the projects list.
  const back = () => (location.key !== 'default' ? navigate(-1) : navigate('/projects'));

  // The backend decides web vs. mobile; anything it won't open gets its message verbatim.
  const openStudio = async () => {
    setBusy('studio');
    try {
      const access = await studioApi.access();
      // fromProject: the studio's back then returns to this entry instead of stacking a new one.
      if (access.available) navigate(`/projects/${id}/studio`, { state: { fromProject: true } });
      else toast.error(access.message);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  if (!project) {
    return (
      <Layout kicker="Project" title="Project details" onBack={back}>
        {error ? <div className="banner banner-error">{error}</div> : <Loader label="Loading project…" />}
      </Layout>
    );
  }

  // The carousel leads; the rest keep the order they were made in.
  const assets = [...(project.assets || [])].sort((a, b) => (b.key === 'carousel') - (a.key === 'carousel'));
  const active = assets.find((a) => a.key === tab) || assets[0];
  const allReady = assets.length > 0 && assets.every((a) => a.status === 'ready');
  const approved = ['Approved', 'Exported'].includes(project.status);
  const awaiting = project.status === 'Awaiting Approval';
  const inReview = project.status === 'In Review';
  // Approving in the app: always once approved (to show it), or when the doctor chose to.
  const showSelfApprove = approved || selfApprove || !EMAIL_APPROVAL;
  // Only finished pictures can be posted. A reel or video script is something to film, so
  // it never goes to Instagram or Facebook; a project with nothing postable only saves to
  // this device.
  const postable = assets.some((a) => ['carousel', 'post', 'images'].includes(a.key));
  const reelBeats = assets.find((a) => a.key === 'reel')?.content?.beats;
  const hasReel = assets.some((a) => a.key === 'reel');
  const shownDestinations = postable ? DESTINATIONS : [];
  const chosen = postable ? destination : 'device';
  // One destination at a time: picking one replaces the last.
  const destinations = [chosen];
  const deviceOn = chosen === 'device';
  const platforms = DESTINATIONS.filter((d) => d.value === chosen).map((d) => d.label);

  // "Save to device" is made here in the browser: one .zip with every asset at full size
  // (see exportProjectFiles). It downloads before the export is recorded, so a file that
  // can't be made never marks the project as exported.
  const saveToDevice = async () => {
    const content = (key) => assets.find((a) => a.key === key)?.content || null;
    const { design, kit, brand } = drawingKit(studio, user);
    const zip = await exportProjectFiles({
      fileStem: slug(project.name),
      design,
      kit,
      brand,
      doctor: studio?.doctor || null,
      carousel: content('carousel')?.slides,
      templateLayout: studio?.template_layout || null,
      backgroundUrls: Object.fromEntries((studio?.background_images || []).map((img) => [img.id, img.url])),
      post: content('post'),
      images: content('images')?.urls,
      scripts: { 'reel-script': content('reel')?.beats, 'video-script': content('script')?.beats },
    });
    download(zip, `${slug(project.name)}-greymatter.zip`);
  };

  const doExport = async () => {
    const names = deviceOn ? 'this device' : platforms[0];
    setBusy('export');
    try {
      if (deviceOn) await saveToDevice();
      setProject(await projectsApi.export(project.id, destinations));
      setExported(names);
    } catch (e) {
      toast.error(e?.response ? errorMessage(e) : `Export failed: ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  const regenerate = () => {
    run(`regen-${active.key}`, () => projectsApi.regenerateAsset(project.id, active.key), `${ASSET_LABELS[active.key]} regenerated.`);
  };
  const regenKey = `regen-${active?.key}`;
  const expand = () => {
    run(`expand-${active.key}`, () => projectsApi.expandAsset(project.id, active.key), `${ASSET_LABELS[active.key]} expanded.`);
  };
  const expandKey = `expand-${active?.key}`;
  const approvalSent = async () => {
    setApprovalDialog(null);
    setSelfApprove(false);
    try {
      setProject(await projectsApi.get(project.id));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const sentOn = project.approval_requested_at
    ? new Date(project.approval_requested_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;
  // 'image' always makes new pictures (credits); 'restore' and 'gradient' are free.
  const pickBackground = async (mode) => {
    if (mode === 'image' && !window.confirm(
      `Generate new background images for the carousel? The words stay as they are, in every language. `
      + `This uses ${BACKGROUND_REGENERATION_CREDITS} AI credits and 1 image, and reopens the review.`,
    )) return;
    const done = {
      image: 'New background images are ready.',
      restore: 'The carousel has its background images back.',
      gradient: 'The carousel now uses your brand gradient. Your images are kept if you switch back.',
      template: 'The carousel is back to its template design. Its background image is kept if you switch back.',
    };
    await run(`bg-${mode}`, () => projectsApi.setCarouselBackground(project.id, mode), done[mode]);
    setStudioVersion((v) => v + 1);
  };
  const carouselAsset = assets.find((a) => a.key === 'carousel');
  const backgroundChoice = carouselAsset?.status === 'ready' && carouselAsset.content?.slides?.length > 0 && (
    <CarouselBackgroundChoice content={carouselAsset.content} studio={studio} busy={busy !== null} onPick={pickBackground} />
  );
  const hasCarousel = assets.some((a) => a.key === 'carousel');
  // Long AI or export calls cover the page with the loader, so nothing is clicked twice.
  const working = {
    strategy: ['Creating your content…', 'Writing the copy and designing the images. This can take up to a minute.'],
    export: deviceOn
      ? ['Preparing your files…', 'Drawing every slide at full size and packing them into one .zip.']
      : ['Exporting your content…', 'Sending it to your chosen destinations.'],
    studio: ['Opening the Content Studio…'],
    'bg-image': ['Designing new backgrounds…', 'Your slides keep their words. This can take up to a minute.'],
    'bg-gradient': ['Applying your brand gradient…'],
    'bg-restore': ['Bringing back your images…'],
    'bg-template': ['Back to the template design…'],
  }[busy] || (busy?.startsWith('regen-')
    ? [`Regenerating the ${(ASSET_LABELS[busy.slice(6)] || 'asset').toLowerCase()}…`, 'This can take a few seconds.']
    : null);

  return (
    <Layout kicker="Project" title="Project details" onBack={back}>
      <section className="card">
        <div className="row gap-8">
          <span className={statusClass(project.status)}>{project.status}</span>
          <span className="fine">{relativeTime(project.updated_at)}</span>
        </div>
        <h2 className="card-title-lg" style={{ fontSize: 19 }}>{project.name}</h2>
        <p className="body mt-6">{project.topic}</p>
        <div className="mt-12">
          <div className="kv">Content type <b>{projectTypesLabel(project)}</b></div>
          <div className="kv">Language <b>{project.language}</b></div>
          <div className="kv">Audience <b>{project.audience}</b></div>
          <div className="kv">Tone <b>{project.tone}</b></div>
        </div>
      </section>

      {/* A draft whose content was never generated (the idea was saved, then generation stopped). */}
      {!project.strategy_approved && (
        <button
          className="btn btn-primary btn-block btn-md"
          disabled={busy === 'strategy'}
          onClick={() => run('strategy', () => projectsApi.approveStrategy(project.id), 'Content generated.')}
        >
          {busy === 'strategy' ? 'Generating content…' : 'Generate content'}
        </button>
      )}

      {project.approval_comment && !approved && (
        <div className="callout-changes" role="note">
          <span className="kicker">Doctor requested changes</span>
          <p className="body mt-6">{project.approval_comment}</p>
        </div>
      )}

      {assets.length > 0 && (
        <section className="card">
          <div className="row gap-7 wrap" role="tablist">
            {assets.map((a) => (
              <button key={a.key} role="tab" aria-selected={active?.key === a.key} className={`tab-sq ${active?.key === a.key ? 'on' : ''}`}
                onClick={() => setTab(a.key)}>
                {ASSET_LABELS[a.key] || a.key}
              </button>
            ))}
          </div>
          <div className="mt-12">
            {active?.key === 'script' && project.video_seconds && <p className="fine">A {durationLabel(project.video_seconds)} video.</p>}
            {active && <AssetBody asset={active} studio={studio} user={user} />}
            {active?.key === 'carousel' && backgroundChoice}
          </div>
          {/* Video scripts now come with a caption; one made before that can add it. */}
          {project.content_type === 'Video script' && !assets.some((a) => a.key === 'caption') && (
            <button className="btn btn-tinted btn-block btn-md mt-14" disabled={busy !== null}
              onClick={() => run('regen-caption', () => projectsApi.regenerateAsset(project.id, 'caption'), 'Caption added.')}>
              Add a caption · 4 credits
            </button>
          )}
          {active && !EXPANDABLE.includes(active.key) && (
            <button className="btn btn-secondary btn-block btn-md mt-14" disabled={busy === regenKey} onClick={regenerate}>
              {busy === regenKey ? 'Regenerating…' : `Regenerate ${(ASSET_LABELS[active.key] || active.key).toLowerCase()}`}
            </button>
          )}
          {active && EXPANDABLE.includes(active.key) && (
            <div className="grid-2 mt-14">
              <button className="btn btn-secondary btn-block btn-md" disabled={busy === regenKey || busy === expandKey} onClick={regenerate}>
                {busy === regenKey ? 'Regenerating…' : `Regenerate ${(ASSET_LABELS[active.key] || active.key).toLowerCase()}`}
              </button>
              <button className="btn btn-tinted btn-block btn-md" disabled={busy === regenKey || busy === expandKey || active.status !== 'ready'}
                title="Keeps every line and adds a few sentences that go deeper · 2 credits" onClick={expand}>
                {busy === expandKey ? 'Expanding…' : 'Expand on this idea'}
              </button>
            </div>
          )}
        </section>
      )}

      {project.strategy_approved && (
        <>
          {EMAIL_APPROVAL && awaiting && (
            <section className="card approval-card">
              <span className="kicker kicker-brand">Awaiting approval</span>
              <p className="body mt-6">
                {project.approval_sent_to ? `Sent to ${project.approval_sent_to}` : 'Sent to the doctor'} for approval{sentOn ? ` on ${sentOn}` : ''}.
                You can still approve it yourself.
              </p>
              <div className="row gap-8 mt-12 wrap">
                <button className="btn btn-secondary btn-sm" onClick={() => setApprovalDialog('resend')}>Resend</button>
                {!selfApprove && <button className="btn btn-tinted btn-sm" onClick={() => setSelfApprove(true)}>Approve myself</button>}
              </div>
            </section>
          )}
          {EMAIL_APPROVAL && inReview && allReady && !selfApprove && (
            <section className="card approval-card">
              <span className="kicker">Approval</span>
              <p className="body mt-6">Send the content to the doctor to review and approve by email, or approve it here if you are the doctor.</p>
              <button className="btn btn-primary btn-block btn-md mt-12" onClick={() => setApprovalDialog('send')}>Send to doctor for approval</button>
              <button className="btn btn-secondary btn-block btn-md mt-8" onClick={() => setSelfApprove(true)}>Skip, I&apos;m the doctor</button>
            </section>
          )}
          {showSelfApprove && (<>
          <button
            className={`check check-single ${project.reviewed ? 'on' : ''}`}
            role="checkbox"
            aria-checked={Boolean(project.reviewed)}
            disabled={approved || busy === 'review'}
            onClick={() => run('review', () => projectsApi.review(project.id, !project.reviewed))}
          >
            <span className="check-box">{project.reviewed && <CheckIcon width={13} height={13} strokeWidth={3} />}</span>
            <span className="check-label">
              {approved
                ? 'This content is approved. Regenerating any asset reopens the review.'
                : 'I have reviewed this content and approve it.'}
            </span>
          </button>
          <button
            className="btn btn-approve btn-block btn-lg"
            disabled={approved || !project.reviewed || !allReady || busy === 'approve'}
            onClick={() => run('approve', () => projectsApi.approve(project.id), 'Approved. Choose where to export it below.')}
          >
            {approved ? 'Approved' : project.reviewed ? 'Approve & export' : 'Approve & export (tick the box above first)'}
          </button>
          </>)}
          {hasCarousel && (
            <button className="btn btn-tinted btn-block btn-md" disabled={busy === 'studio'} onClick={openStudio}>
              {busy === 'studio' ? 'Opening…' : 'Web Content Studio'}
            </button>
          )}
        </>
      )}

      {approved && (
        <section className="card" style={{ padding: '14px 16px 16px' }}>
          <span className="day-name">Export to</span>
          <div role="radiogroup" aria-label="Export to">
            {shownDestinations.length > 0 && <div className="grid-2 mt-12">
              {shownDestinations.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  role="radio"
                  aria-checked={chosen === d.value}
                  className={`toggle-tile ${chosen === d.value ? 'on' : ''}`}
                  onClick={() => setDestination(d.value)}
                >
                  <svg {...svgProps}>{d.icon}</svg>
                  {d.label}
                </button>
              ))}
            </div>}
            <button type="button" role="radio" aria-checked={deviceOn} className={`toggle-tile toggle-wide ${deviceOn ? 'on' : ''}`}
              onClick={() => setDestination('device')}>
              <svg {...svgProps} width={20} height={20}><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M4 19h16" /></svg>
              <div>
                <div className="row-title" style={{ fontSize: 13.5 }}>Save to device</div>
                <div className="row-sub" style={{ fontSize: 11.5 }}>One .zip: slides, post and images as PNG, plus reel and video scripts</div>
              </div>
            </button>
          </div>
          <p className="note" style={{ color: 'var(--muted)', marginTop: 11 }}>
            {deviceOn ? 'The original files, saved to this device.' : `Sized for ${platforms[0]} on export.`}
          </p>
          {!deviceOn && hasReel && (
            <div className="banner banner-warn row gap-8" role="alert" style={{ marginTop: 10, alignItems: 'flex-start' }}>
              <svg {...svgProps} width={18} height={18} aria-hidden="true" style={{ flex: 'none', color: 'var(--warn)' }}>
                <path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 10v4.5" /><path d="M12 17.5h.01" />
              </svg>
              <span>
                {hasCarousel ? 'The carousel' : 'Your images'} and caption go to {platforms[0]}. The reel script isn&apos;t posted; save it to your device to film it.
              </span>
            </div>
          )}
        </section>
      )}

      {approved && (
        <button className="btn btn-primary btn-block btn-lg" disabled={busy === 'export'} onClick={doExport}>
          {busy === 'export' ? 'Exporting…' : deviceOn ? 'Save to device' : `Export to ${platforms[0]}`}
        </button>
      )}

      {working && <Loader overlay label={working[0]} sub={working[1]} />}
      {exported !== null && (
        <ExportSuccess
          destinations={exported}
          onDone={() => navigate('/projects')}
          action={exported !== 'this device' && reelBeats?.length ? {
            label: 'Download reel script',
            onClick: () => download(new Blob([scriptText(reelBeats)], { type: 'text/plain' }), `${slug(project.name)}-reel-script.txt`),
          } : null}
        />
      )}
      {approvalDialog && (
        <ApprovalDialog projects={[project]} resend={approvalDialog === 'resend'} onSent={approvalSent} onClose={() => setApprovalDialog(null)} />
      )}
    </Layout>
  );
}
