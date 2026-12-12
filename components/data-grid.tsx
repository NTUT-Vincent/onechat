"use client";

import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { useMemo, useState } from "react";
import {
  flexRender, getCoreRowModel, getFilteredRowModel,
  getPaginationRowModel, getSortedRowModel, useReactTable,
  type ColumnDef, type VisibilityState, type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";

type Props = { title: string; columns: string[]; rows: string[][] };

function csvValue(value: string) {
  // 防止 Excel / Sheets 將資料解讀為公式。
  const safe = /^[\s]*[=+\-@]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function DataGrid({ title, columns, rows }: Props) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<RowSelectionState>({});
  const [visibility, setVisibility] = useState<VisibilityState>({});

  const data = useMemo(
    () => (rows ?? []).filter((row) => row.length === (columns ?? []).length),
    [rows, columns]
  );

  const definitions = useMemo<ColumnDef<string[]>[]>(
    () => (columns ?? []).map((header, index) => ({
      id: "column-" + index,
      header,
      accessorFn: (row) => row[index] ?? "",
      sortingFn: (a, b, id) => {
        const left = String(a.getValue(id) ?? "");
        const right = String(b.getValue(id) ?? "");
        const n1 = Number(left.replaceAll(",", ""));
        const n2 = Number(right.replaceAll(",", ""));
        return left.trim() && right.trim() && Number.isFinite(n1) && Number.isFinite(n2)
          ? n1 - n2
          : left.localeCompare(right, undefined, { numeric: true });
      },
    })),
    [columns]
  );

  const table = useReactTable({
    data,
    columns: definitions,
    state: {
      sorting,
      globalFilter: search,
      rowSelection: selected,
      columnVisibility: visibility,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setSearch,
    onRowSelectionChange: setSelected,
    onColumnVisibilityChange: setVisibility,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    globalFilterFn: "includesString",
    enableRowSelection: true,
    initialState: {
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  });

  function exportCSV() {
    const visible = table.getVisibleLeafColumns();
    const filtered = table.getPrePaginationRowModel().rows;
    const chosen = filtered.filter((row) => row.getIsSelected());
    const exported = chosen.length ? chosen : filtered;
    const csv = [
      visible.map((column) => csvValue(String(column.columnDef.header ?? ""))).join(","),
      ...exported.map((row) =>
        visible.map((column) => csvValue(String(row.getValue(column.id) ?? ""))).join(",")
      ),
    ].join("\r\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = (title.replace(/[\\/:*?"<>|]/g, "_") || "table") + ".csv";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="gen-card gen-extended gen-grid-card">
      <div className="gen-widget-heading">
        <h3>{title}</h3>
        <button type="button" className="secondary-button" onClick={exportCSV}>
          匯出 CSV
        </button>
      </div>

      <div className="gen-grid-toolbar">
        <input type="search" value={search} onChange={(event) => {
          setSearch(event.target.value);
          table.setPageIndex(0);
        }} placeholder="搜尋全部欄位..." aria-label="搜尋資料表格" />
        <details className="gen-grid-columns">
          <summary>顯示欄位</summary>
          <div>
            {table.getAllLeafColumns().map((column) => (
              <label key={column.id}>
                <input type="checkbox" checked={column.getIsVisible()}
                  disabled={column.getIsVisible() && table.getVisibleLeafColumns().length === 1}
                  onChange={column.getToggleVisibilityHandler()} />
                {String(column.columnDef.header)}
              </label>
            ))}
          </div>
        </details>
      </div>

      <div className="gen-table-scroll">
        <table className="gen-data-table gen-grid-table">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                <th>
                  <input type="checkbox" aria-label="選取當頁全部列"
                    checked={table.getIsAllPageRowsSelected()}
                    onChange={(event) => table.toggleAllPageRowsSelected(event.target.checked)} />
                </th>
                {group.headers.map((header) => (
                  <th key={header.id}
                    aria-sort={header.column.getIsSorted() === "asc" ? "ascending"
                      : header.column.getIsSorted() === "desc" ? "descending" : "none"}>
                    <button type="button" onClick={header.column.getToggleSortingHandler()}>
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getIsSorted() === "asc" ? <ArrowUp size={14} />
                        : header.column.getIsSorted() === "desc" ? <ArrowDown size={14} /> : <ArrowUpDown size={14} />}
                    </button>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} data-selected={row.getIsSelected()}>
                  <td>
                    <input type="checkbox" aria-label="選取此列"
                      checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()} />
                  </td>
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr><td colSpan={table.getVisibleLeafColumns().length + 1}>沒有符合條件的資料</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <footer className="gen-grid-footer">
        <span>{table.getFilteredRowModel().rows.length} / {data.length} 列</span>
        <div>
          <label>每頁{" "}
            <select value={table.getState().pagination.pageSize}
              onChange={(event) => table.setPageSize(Number(event.target.value))}>
              {[5, 10, 20].map((size) => <option value={size} key={size}>{size}</option>)}
            </select>
          </label>
          <button type="button" disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}>上一頁</button>
          <span>{table.getState().pagination.pageIndex + 1} /{" "}
            {Math.max(1, table.getPageCount())}</span>
          <button type="button" disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}>下一頁</button>
        </div>
      </footer>
    </section>
  );
}
