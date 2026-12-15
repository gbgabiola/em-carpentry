"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ProjectCards } from "./ProjectCards";
import type { PortfolioProject } from "@/features/projects/data";
export function PortfolioBrowser({
  projects,
}: {
  projects: PortfolioProject[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(0);
  // The fields are uncontrolled so that React never overwrites what a visitor
  // types, including text entered before the page's scripts have loaded.
  const queryField = useRef<HTMLInputElement>(null);
  const categoryField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const restore = (event?: PopStateEvent) => {
      const search = new URLSearchParams(window.location.search);
      const q = (search.get("q") ?? "").slice(0, 100);
      const c = (search.get("category") ?? "").slice(0, 80);
      setQuery(q);
      setCategory(c);
      // On first load keep any text already typed; history navigation restores
      // the fields to match the address.
      for (const [field, value] of [
        [queryField.current, q],
        [categoryField.current, c],
      ] as const)
        if (field && (event || !field.value)) field.value = value;
      setPage(
        Math.max(
          0,
          Math.min(10000, parseInt(search.get("page") ?? "0", 10) || 0),
        ),
      );
    };
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function navigate(q: string, c: string, p: number) {
    setQuery(q);
    setCategory(c);
    setPage(p);
    const search = new URLSearchParams({ q, category: c, page: String(p) });
    window.history.pushState(null, "", `/projects/?${search}`);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const q = String(form.get("q") ?? "")
      .trim()
      .slice(0, 100);
    const c = String(form.get("category") ?? "")
      .trim()
      .slice(0, 80);
    if (queryField.current) queryField.current.value = q;
    if (categoryField.current) categoryField.current.value = c;
    navigate(q, c, 0);
  }
  const filtered = projects.filter(
    (project) =>
      (!query || project.title.toLowerCase().includes(query.toLowerCase())) &&
      (!category || project.category === category),
  );
  const visible = filtered.slice(page * 12, page * 12 + 12);
  return (
    <>
      <form className="project-search" action="/projects/" onSubmit={submit}>
        <label>
          Search projects
          <input type="search" name="q" maxLength={100} ref={queryField} />
        </label>
        <label>
          Category
          <input
            name="category"
            maxLength={80}
            ref={categoryField}
            placeholder="All categories"
          />
        </label>
        <button type="submit" className="button button-primary">
          Search
        </button>
      </form>
      {visible.length ? (
        <ProjectCards projects={visible} />
      ) : (
        <section className="empty-panel">
          <h2>
            {query || category || page
              ? "No matching projects"
              : "No projects published yet"}
          </h2>
          <p>
            Approved photographs and descriptions appear here after publication.
          </p>
        </section>
      )}
      <nav aria-label="Project pages" className="button-row">
        {page > 0 && (
          <button
            type="button"
            className="text-link"
            onClick={() => navigate(query, category, page - 1)}
          >
            Previous page
          </button>
        )}
        {filtered.length > (page + 1) * 12 && (
          <button
            type="button"
            className="text-link"
            onClick={() => navigate(query, category, page + 1)}
          >
            Next page
          </button>
        )}
      </nav>
    </>
  );
}
