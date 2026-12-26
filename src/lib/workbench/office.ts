import Papa from 'papaparse';
import { el, setup } from './ui';

function excel(s: string) {
  if (/^\d+$/.test(s)) {
    let n = Number(s),
      letters = '';
    if (n < 1 || n > 16384) throw Error();
    while (n) {
      n--;
      letters = String.fromCharCode(65 + (n % 26)) + letters;
      n = Math.floor(n / 26);
    }
    return letters;
  }
  if (!/^[a-z]{1,3}$/i.test(s)) throw Error();
  const n = [...s.toUpperCase()].reduce((a, v) => 26 * a + v.charCodeAt(0) - 64, 0);
  if (n > 16384) throw Error();
  return String(n);
}
function parse(s: string, delimiter = '', maxColumns = 200) {
  const parsed = Papa.parse<string[]>(s, {
    delimiter,
    delimitersToGuess: [',', '\t', ';', '|'],
    skipEmptyLines: true,
    preview: 10002,
  });
  const rows = parsed.data;
  if (
    !rows.length ||
    rows.length > 10001 ||
    rows[0].length > maxColumns ||
    rows.some((row) => row.length !== rows[0].length) ||
    parsed.errors.some((error) => error.type !== 'Delimiter')
  )
    throw Error();
  return rows;
}
function tableMarkup(rows: string[][], html: boolean) {
  if (html) {
    const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    return [
      '<table>',
      ...rows.map((row, i) => {
        const tag = i ? 'td' : 'th';
        return '  <tr>' + row.map((x) => '<' + tag + '>' + escape(x) + '</' + tag + '>').join('') + '</tr>';
      }),
      '</table>',
    ].join('\n');
  }
  const lines = rows.map(
    (row) =>
      '| ' +
      row
        .map((x) =>
          x.replaceAll('\\', '\\\\').replaceAll('|', '\\|').replaceAll('<', '&lt;').replace(/\r?\n/g, '<br>'),
        )
        .join(' | ') +
      ' |',
  );
  lines.splice(1, 0, '| ' + '--- | '.repeat(rows[0].length).trimEnd());
  return lines.join('\n');
}
function placeholder(size: number, characters: boolean) {
  const words =
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Aenean dignissim metus ac sapien tincidunt, id commodo erat congue. Quisque vitae erat feugiat, tempus risus at, rhoncus justo. Donec eget nulla sed ligula malesuada porta. Maecenas eget nisi vel nunc mollis eleifend non a turpis. Curabitur consectetur felis ac libero volutpat venenatis.'.split(
      ' ',
    );
  if (!Number.isInteger(size) || size < 1 || size > (characters ? 50000 : 5000)) throw Error();
  const body = Array.from({ length: size }, (_, i) => words[i % words.length]).join(' ');
  return characters ? body.slice(0, size) : body;
}
type Mode = 'csv' | 'view' | 'table' | 'excel' | 'lorem' | 'slug' | 'list';
export function office(mode: Mode) {
  const { t, preview, panel, button, select, input, clear, stat, download, fail, live, reset } = setup();
  const tabular = ['table', 'csv', 'view'].includes(mode);
  const file = tabular ? input(t.file, '', 'file') : null;
  const direction =
    mode === 'csv'
      ? select(t.direction, ['CSV → JSON', 'JSON → CSV'])
      : mode === 'list'
        ? select(t.direction, [t.join, t.separate])
        : null;
  const format = mode === 'table' ? select(t.format, ['Markdown', 'HTML']) : null;
  const limit = mode === 'lorem' ? select(t.unit, [t.words, t.characters]) : null;
  const count = limit ? input(t.count, '100') : null;
  const delimiter =
    tabular || mode === 'list'
      ? select(t.delimiter, [...(tabular ? [t.auto] : []), ',', ';', 'Tab', '|'])
      : null;
  const separator = mode === 'slug' ? select(t.delimiter, ['-', '_']) : null;
  const source = count ? null : el('textarea', el('label', panel, t.source));
  const sample = 'City,Code\nMadrid,001\nJakarta,002\nShanghai,003';
  if (source)
    source.defaultValue = tabular
      ? sample
      : mode === 'excel'
        ? 'A\n27\nXFD'
        : mode === 'slug'
          ? 'Café & Design 2026'
          : 'Madrid\nJakarta\nShanghai';
  const filter = mode === 'view' ? input(t.filter, '', 'search') : null;
  if (filter) filter.required = false;
  const result = filter ? null : el('textarea', el('label', preview, t.result));
  if (result) {
    result.readOnly = true;
    result.rows = 9;
  }
  const copy = result
    ? button(
        t.copy,
        async () => {
          try {
            await navigator.clipboard.writeText(result.value);
            copy!.textContent = t.copied;
          } catch {
            result.select();
          }
        },
        preview,
        true,
      )
    : null;
  if (file && source) {
    file.accept = '.csv,.tsv,.txt' + (mode === 'csv' ? ',.json' : '');
    file.required = false;
    file.onchange = async () => {
      const f = file.files?.[0];
      if (!f) return;
      panel.inert = true;
      try {
        if (f.size > 2 * 1024 ** 2) throw Error();
        source.value = await f.text();
        if (direction) direction.selectedIndex = Number(/\.json$/i.test(f.name));
        update();
      } catch {
        source.value = '';
        update();
        fail();
      } finally {
        panel.inert = false;
      }
    };
    source.oninput = () => (file.value = '');
  }
  if (direction && source)
    direction.addEventListener('input', () => {
      if (result?.value) source.value = result.value;
      if (file) file.value = '';
    });
  function update() {
    clear();
    if (copy) {
      copy.disabled = true;
      copy.textContent = t.copy;
    }
    if (result) result.value = '';
    if (filter) preview.replaceChildren();
    const s = source?.value ?? '';
    if (!count && !s.trim()) return;
    let value = '',
      ext = 'txt';
    const sep = delimiter ? ['', ',', ';', '\t', '|'][delimiter.selectedIndex + Number(!tabular)] : '';
    try {
      if (s.length > 2097152) throw Error();
      if (count && limit) value = placeholder(count.valueAsNumber, !!limit.selectedIndex);
      else if (mode === 'excel')
        value = s
          .trim()
          .split(/[\s,，;]+/)
          .map(excel)
          .join('\n');
      else if (separator)
        value = s
          .split(/\r?\n/)
          .map(
            (line) =>
              line
                .normalize('NFKD')
                .replace(/\p{M}+/gu, '')
                .toLowerCase()
                .match(/[\p{L}\p{N}]+/gu)
                ?.join(separator.value) ?? '',
          )
          .join('\n');
      else if (mode === 'list') {
        if (direction?.selectedIndex) value = parse(s, sep, 10000).flat().join('\n');
        else
          value = Papa.unparse([s.split(/\r?\n/).filter((x) => x.trim())], {
            delimiter: sep,
          });
      } else if (direction?.selectedIndex) {
        const items = JSON.parse(s);
        if (
          !Array.isArray(items) ||
          !items.length ||
          items.length > 10000 ||
          items.some(
            (obj) =>
              !obj ||
              typeof obj !== 'object' ||
              Array.isArray(obj) ||
              Object.values(obj).some((x) => x !== null && typeof x === 'object'),
          )
        )
          throw Error();
        const keys = [...new Set(items.flatMap((obj) => Object.keys(obj)))];
        if (!keys.length || keys.length > 200) throw Error();
        value = Papa.unparse(
          [keys, ...items.map((obj) => keys.map((key) => (Object.hasOwn(obj, key) ? obj[key] : '')))],
          { delimiter: sep || ',', escapeFormulae: true },
        );
        ext = 'csv';
      } else {
        const rows = parse(s, sep),
          headers = rows[0];
        if (format) {
          value = tableMarkup(rows, !!format.selectedIndex);
          ext = format.selectedIndex ? 'html' : 'md';
        } else if (filter) {
          const q = filter.value.toLowerCase();
          const found = rows.slice(1).filter((row) => !q || row.some((v) => v.toLowerCase().includes(q)));
          const wrap = el('div', preview, '', 'csv-scroll');
          const table = el('table', wrap);
          const heading = el('tr', el('thead', table));
          for (const header of headers) el('th', heading, header).scope = 'col';
          const body = el('tbody', table);
          const pager = el('div', preview, '', 'csv-pager');
          const prev = button('←', () => renderPage(page - 1), pager, true);
          prev.setAttribute('aria-label', t.prev);
          const status = el('span', pager);
          const next = button('→', () => renderPage(page + 1), pager, true);
          next.setAttribute('aria-label', t.next);
          let page = 0;
          function renderPage(index: number) {
            page = index;
            const start = page * 100;
            body.replaceChildren();
            for (const row of found.slice(start, start + 100)) {
              const tr = el('tr', body);
              for (const cell of row) el('td', tr, cell);
            }
            prev.disabled = page === 0;
            next.disabled = start + 100 >= found.length;
            pager.hidden = found.length <= 100;
            status.textContent = start + 1 + '–' + Math.min(start + 100, found.length) + ' / ' + found.length;
            wrap.scrollTop = 0;
          }
          renderPage(0);
          stat(t.rows, found.length);
          stat(t.cols, headers.length);
          value = Papa.unparse([headers, ...found], { escapeFormulae: true });
          ext = 'csv';
        } else {
          if (
            rows.length * JSON.stringify(headers).length > 8000000 ||
            headers.some((x) => !x.trim()) ||
            new Set(headers).size !== headers.length
          )
            throw Error();
          value = JSON.stringify(
            rows.slice(1).map((row) => Object.fromEntries(headers.map((key, i) => [key, row[i]]))),
            null,
            2,
          );
          ext = 'json';
        }
      }
      if (!value) throw Error();
      if (result && copy) {
        result.value = value;
        copy.disabled = false;
      }
      download(
        new Blob([value], { type: 'text/plain;charset=utf-8' }),
        (filter ? 'filtered' : mode) + '.' + ext,
      );
    } catch {
      fail();
    }
  }
  live(update);
  reset(update);
}
