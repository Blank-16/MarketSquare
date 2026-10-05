interface PaginationControlsProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function PaginationControls({ page, totalPages, onPageChange }: PaginationControlsProps) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-end gap-3 border-t border-line px-5 py-4"
    >
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onPageChange(page - 1)}
        className="rounded-full border border-line px-4 py-2 text-xs font-semibold disabled:opacity-40"
      >
        Previous
      </button>
      <span className="text-xs font-semibold text-ink-500">
        Page {page + 1} of {totalPages}
      </span>
      <button
        type="button"
        disabled={page + 1 >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="rounded-full border border-line px-4 py-2 text-xs font-semibold disabled:opacity-40"
      >
        Next
      </button>
    </nav>
  );
}
