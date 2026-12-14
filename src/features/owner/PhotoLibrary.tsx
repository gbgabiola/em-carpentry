"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ownerServices } from "./auth";
import type { OwnerPhoto } from "./api";
export function PrivatePhotoPreview({ id, alt }: { id: string; alt: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [src, setSrc] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!host.current) return;
    const observer = new IntersectionObserver(
      (entries) => setVisible(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: "100px" },
    );
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible) return;
    let active = true;
    let url = "";
    setError(false);
    ownerServices()
      .api.previewPhoto(id)
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
      setSrc("");
    };
  }, [id, visible]);
  return (
    <div ref={host} style={{ minHeight: "8rem" }}>
      {src ? (
        <Image
          unoptimized
          src={src}
          alt={alt || "Private project photo preview"}
          width={400}
          height={300}
          className="portfolio-image"
        />
      ) : (
        <p>
          {error ? "Photo preview is unavailable." : "Private photo preview"}
        </p>
      )}
    </div>
  );
}
export function PhotoLibrary({ enabled }: { enabled: boolean }) {
  const [photos, setPhotos] = useState<OwnerPhoto[]>([]);
  const [page, setPage] = useState(1);
  const [next, setNext] = useState(false);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Reload after an explicit library refresh or deletion.
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    ownerServices()
      .api.listPhotos(page)
      .then((result) => {
        if (active) {
          setPhotos(result.photos);
          setNext(result.hasNext);
        }
      })
      .catch(() => {
        if (active) setMessage("The photo library is temporarily unavailable.");
      });
    return () => {
      active = false;
    };
  }, [page, version, enabled]);
  async function download(id: string) {
    setBusy(true);
    try {
      const blob = await ownerServices().api.previewPhoto(id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${id}.webp`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(
        "Photo backup downloaded. Store it outside the repository and public folders.",
      );
    } catch {
      setMessage("Photo download failed. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    if (
      !window.confirm(
        "Permanently delete this unused private photo? Save a backup and any unsaved project work first.",
      )
    )
      return;
    setBusy(true);
    try {
      await ownerServices().api.deletePhoto(id);
      setVersion((value) => value + 1);
      setMessage("Unused photo deleted.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Photo deletion was not confirmed. Retry deletion.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!enabled)
    return (
      <section>
        <h2>Photo library</h2>
        <p>
          Private uploads are not connected yet. Contact the developer to finish
          the storage setup.
        </p>
      </section>
    );
  return (
    <section className="cms-stack">
      <h2>Photo library</h2>
      <p>
        Uploads stay private. A photo becomes public only when an approved
        website build includes it. Save project edits before deleting unused
        photos.
      </p>
      <button
        type="button"
        className="text-link"
        disabled={busy}
        onClick={() => setVersion((value) => value + 1)}
      >
        Reload photo library
      </button>
      {!photos.length && (
        <p className="empty-panel">No private photos have been uploaded yet.</p>
      )}
      <div className="cms-card-grid" hidden={!photos.length}>
        {photos.map((photo) => (
          <article className="cms-card" key={photo.id}>
            <PrivatePhotoPreview id={photo.id} alt="Private library photo" />
            <p>
              {photo.width} × {photo.height} pixels ·{" "}
              {Math.ceil(photo.bytes / 1024)} KiB
            </p>
            <p>
              {photo.deleting
                ? "Deletion pending; retry deletion."
                : photo.used
                  ? "Used by a saved project or the published website"
                  : "Not used by a saved project"}
            </p>
            <button
              type="button"
              className="text-link"
              disabled={busy || photo.deleting}
              onClick={() => download(photo.id)}
            >
              Download photo backup
            </button>
            <button
              type="button"
              className="text-link danger-link"
              disabled={busy || photo.used}
              onClick={() => remove(photo.id)}
            >
              Delete unused photo
            </button>
          </article>
        ))}
      </div>
      {message && <p role="status">{message}</p>}
      <nav aria-label="Photo library pages" className="button-row">
        <button
          type="button"
          className="text-link"
          disabled={page === 1 || busy}
          onClick={() => setPage((value) => value - 1)}
        >
          Previous photos
        </button>
        <span>Page {page}</span>
        <button
          type="button"
          className="text-link"
          disabled={!next || busy}
          onClick={() => setPage((value) => value + 1)}
        >
          Next photos
        </button>
      </nav>
    </section>
  );
}
