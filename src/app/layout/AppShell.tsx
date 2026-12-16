import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useNavigationType, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/api";
import { track } from "@/lib/analytics";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { SearchOverlay } from "@/features/search/SearchOverlay";
import { searchResultsQueryOptions } from "@/features/search/searchQueries";
import {
  SEARCH_PARAM_KEYS,
  applyDraftToParams,
  createDefaultDraft,
  describeSearch,
  draftFromParams,
  draftHasErrors,
  queryFromParams,
  type SearchDraft,
} from "@/features/search/searchDraft";
import { AccountNav } from "./AccountNav";
import { HeaderSearchTrigger } from "./HeaderSearchTrigger";
import "./AppShell.css";

const buildHref = (pathname: string, params: URLSearchParams) => {
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
};

/** History state on entries the search panel writes, so that URL change does not overwrite the draft. */
const SEARCH_PANEL_STATE = { fromSearchPanel: true } as const;
const isSearchPanelState = (state: unknown) =>
  typeof state === "object" && state !== null && (state as { fromSearchPanel?: unknown }).fromSearchPanel === true;

const canonicalHref = (href: string) => {
  const [pathname, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  params.sort();
  return buildHref(pathname, params);
};

/**
 * The header, the search panel and the page. The search draft lives here so the header trigger can
 * summarise it while the panel is closed.
 */
export function AppShell() {
  const api = useApi();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isMobile = useMediaQuery("(max-width: 743px)");
  const isHome = location.pathname === "/";
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState<SearchDraft>(() => draftFromParams(searchParams));
  const searchDisplay = useMemo(() => describeSearch(searchDraft), [searchDraft]);

  // The draft follows the URL when the visitor moves (Back/Forward, a link, first load). When the URL moved
  // because the panel searched, the draft already holds that search plus anything typed since: copying the
  // URL back would erase those letters (FE-1).
  const navigationType = useNavigationType();
  const urlChangedBySearchPanel = navigationType !== "POP" && isSearchPanelState(location.state);
  useEffect(() => {
    if (urlChangedBySearchPanel) return;
    setSearchDraft(draftFromParams(searchParams));
  }, [searchParams, urlChangedBySearchPanel]);

  // One history entry per search: the first change after the panel opens adds an entry (Back returns to the
  // results before it), later changes while it stays open update that entry.
  const searchEntryAddedRef = useRef(false);
  const currentHref = canonicalHref(`${location.pathname}${location.search}`);
  // Read after an await, so it must not be the value captured when the search started.
  const currentHrefRef = useRef(currentHref);
  currentHrefRef.current = currentHref;
  const searchHrefRef = useRef<string | null>(null);

  useEffect(() => {
    // The visitor moved somewhere else (Back, a link): the next search starts a new entry.
    if (searchHrefRef.current !== null && currentHref !== searchHrefRef.current) searchEntryAddedRef.current = false;
  }, [currentHref]);

  /** Returns false when the URL already shows this search. */
  const navigateToSearch = (href: string) => {
    const target = canonicalHref(href);
    if (target === currentHrefRef.current) return false;
    searchHrefRef.current = target;
    navigate(href, { replace: searchEntryAddedRef.current, state: SEARCH_PANEL_STATE });
    searchEntryAddedRef.current = true;
    return true;
  };

  // Only the latest search may move the page: an older one that answers late must not show its results.
  const latestSearchRef = useRef(0);

  const commitSearch = (draft: SearchDraft, options: { close?: boolean } = {}) => {
    if (draftHasErrors(draft)) return false;
    const searchId = ++latestSearchRef.current;
    const base = isHome ? new URLSearchParams(searchParams) : new URLSearchParams();
    const params = applyDraftToParams(base, draft);
    const query = queryFromParams(params);
    track(api, {
      name: "search_submitted",
      props: { has_keyword: Boolean(query.q), has_dates: Boolean(query.from), has_price: query.minPrice !== undefined || query.maxPrice !== undefined },
    });
    if (options.close) setSearchOpen(false);
    // Load the first page before the URL moves, so the results never flash empty. An explicit search always
    // asks the server again, even when the same results are cached.
    void queryClient
      .fetchQuery({ ...searchResultsQueryOptions(api, query), staleTime: 0 })
      .catch(() => undefined)
      .then(() => {
        if (searchId === latestSearchRef.current) navigateToSearch(buildHref("/", params));
      });
    return true;
  };

  const clearSearch = () => {
    const params = isHome ? new URLSearchParams(searchParams) : new URLSearchParams();
    SEARCH_PARAM_KEYS.forEach((key) => params.delete(key));
    latestSearchRef.current += 1; // a search still loading must not bring back what was cleared
    setSearchDraft(createDefaultDraft());
    navigateToSearch(buildHref("/", params));
  };

  const openSearch = () => {
    searchEntryAddedRef.current = false;
    setSearchOpen(true);
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/" className="app-header__logo">
          Lendlot
        </Link>
        <div className="app-header__search">
          <HeaderSearchTrigger
            title={searchDisplay.title}
            description={searchDisplay.description}
            expanded={searchOpen}
            onClick={() => (searchOpen ? setSearchOpen(false) : openSearch())}
          />
          <SearchOverlay
            open={searchOpen}
            draft={searchDraft}
            onDraftChange={setSearchDraft}
            onCommit={commitSearch}
            onClear={clearSearch}
            onClose={() => setSearchOpen(false)}
            presentation={isMobile ? "sheet" : "inline"}
          />
        </div>
        <AccountNav />
      </header>
      <main className="app-main">
        <Outlet />
      </main>
      <footer className="app-footer muted">© {new Date().getFullYear()} Lendlot. Borrow it, return it, repeat.</footer>
    </div>
  );
}
