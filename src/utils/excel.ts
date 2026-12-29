import * as XLSX from 'xlsx';
import type { DrawRecord, Participant, SecretSantaPair, TeamResult } from '../types';
import { uid } from './random';

function normalizeHeader(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Parses pasted text from Excel/Google Sheets (TSV), CSV, pipe-delimited, or plain newline names.
 * Supports:
 * - "Nguyễn Văn A"
 * - "NV001\tNguyễn Văn A\tKỹ thuật\t2"
 * - "Nguyễn Văn A, Kỹ thuật, 1"
 */
export function parseTextParticipants(rawText: string, existingCount = 0): Participant[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const result: Participant[] = [];
  lines.forEach((line, idx) => {
    let parts: string[];
    if (line.includes('\t')) {
      parts = line.split('\t').map((s) => s.trim());
    } else if (line.includes('|')) {
      parts = line.split('|').map((s) => s.trim());
    } else if (line.includes(',')) {
      parts = line.split(',').map((s) => s.trim());
    } else {
      parts = [line];
    }

    // Skip obvious header line
    if (idx === 0) {
      const joined = normalizeHeader(parts.join(' '));
      if (joined.includes('hoten') && (joined.includes('manv') || joined.includes('phongban'))) {
        return;
      }
    }

    let code = '';
    let name = '';
    let department = 'Chung';
    let weight = 1;

    if (parts.length === 1) {
      name = parts[0];
    } else if (parts.length >= 2) {
      // Heuristic: if first column looks like an employee code (no spaces or starts with letters+digits)
      const firstLooksLikeCode = /^[A-Za-z0-9_-]{2,12}$/.test(parts[0]) && /\d/.test(parts[0]);
      if (firstLooksLikeCode) {
        code = parts[0];
        name = parts[1] || '';
        department = parts[2] || 'Chung';
        weight = Number(parts[3]) || 1;
      } else {
        name = parts[0];
        department = parts[1] || 'Chung';
        if (parts[2]) {
          const maybeWeight = Number(parts[2]);
          if (!Number.isNaN(maybeWeight) && maybeWeight > 0) {
            weight = maybeWeight;
          } else {
            code = parts[2];
            weight = Number(parts[3]) || 1;
          }
        }
      }
    }

    if (!name.trim()) return;
    const seq = existingCount + result.length + 1;
    result.push({
      id: uid('p'),
      code: code || `NV${String(seq).padStart(3, '0')}`,
      name: name.trim(),
      department: department.trim() || 'Chung',
      weight: Math.max(1, Math.round(weight)),
      active: true,
    });
  });

  return result;
}

/** Import .xlsx, .xls, or .csv file using SheetJS. */
export async function importExcelFile(file: File, existingCount = 0): Promise<Participant[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (rows.length === 0) return [];

  const firstRow = rows[0].map((c) => normalizeHeader(String(c ?? '')));
  let codeIdx = firstRow.findIndex((h) => ['manv', 'ma', 'code', 'id', 'msnv', 'stt'].includes(h));
  let nameIdx = firstRow.findIndex((h) =>
    ['hoten', 'ten', 'hovaten', 'name', 'fullname', 'nhanvien'].includes(h)
  );
  let deptIdx = firstRow.findIndex((h) =>
    ['phongban', 'bophan', 'dept', 'department', 'team', 'nhom'].includes(h)
  );
  let weightIdx = firstRow.findIndex((h) =>
    ['trongso', 'tyle', 'weight', 'phieu', 'soluot', 'ticket'].includes(h)
  );

  const hasHeader = nameIdx >= 0 || codeIdx >= 0 || deptIdx >= 0;
  const startRow = hasHeader ? 1 : 0;

  if (nameIdx < 0) {
    nameIdx = hasHeader ? (codeIdx === 0 ? 1 : 0) : firstRow.length >= 2 && rows[0][0] ? 1 : 0;
  }

  const out: Participant[] = [];
  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const rawName = String(row[nameIdx] ?? '').trim();
    if (!rawName) continue;
    const rawCode = codeIdx >= 0 ? String(row[codeIdx] ?? '').trim() : '';
    const rawDept = deptIdx >= 0 ? String(row[deptIdx] ?? '').trim() : '';
    const rawWeight = weightIdx >= 0 ? Number(row[weightIdx]) : 1;
    const seq = existingCount + out.length + 1;

    out.push({
      id: uid('p'),
      code: rawCode || `NV${String(seq).padStart(3, '0')}`,
      name: rawName,
      department: rawDept || 'Chung',
      weight: Number.isFinite(rawWeight) && rawWeight > 0 ? Math.round(rawWeight) : 1,
      active: true,
    });
  }
  return out;
}

export function downloadTemplateExcel(): void {
  const data = [
    ['Mã NV', 'Họ tên', 'Phòng ban', 'Trọng số'],
    ['NV001', 'Nguyễn Minh Tuấn', 'Kỹ thuật', 1],
    ['NV002', 'Trần Thị Thu Hà', 'Kinh doanh', 1],
    ['NV003', 'Lê Hoàng Nam', 'Marketing', 2],
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 12 }, { wch: 24 }, { wch: 18 }, { wch: 12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'DanhSach');
  XLSX.writeFile(wb, 'mau-danh-sach-boc-tham.xlsx');
}

export function exportHistoryExcel(records: DrawRecord[], eventTitle: string): void {
  const rows: Array<Record<string, string | number>> = [];
  let stt = 1;
  for (const rec of records) {
    const timeStr = new Date(rec.timestamp).toLocaleString('vi-VN');
    for (const w of rec.winners) {
      rows.push({
        STT: stt++,
        'Thời gian': timeStr,
        'Giải thưởng': rec.prizeName,
        'Mã NV': w.code,
        'Họ tên': w.name,
        'Phòng ban': w.department,
        'Hình thức': rec.mode,
      });
    }
  }
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 20 },
    { wch: 28 },
    { wch: 12 },
    { wch: 24 },
    { wch: 18 },
    { wch: 12 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'KetQuaTrungGiai');
  const slug = eventTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'boc-tham';
  XLSX.writeFile(wb, `ket-qua-${slug}.xlsx`);
}

export function exportTeamsExcel(teams: TeamResult[]): void {
  const rows: Array<Record<string, string | number>> = [];
  teams.forEach((team) => {
    team.members.forEach((m, idx) => {
      rows.push({
        Đội: team.name,
        STT: idx + 1,
        'Mã NV': m.code,
        'Họ tên': m.name,
        'Phòng ban': m.department,
      });
    });
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 18 }, { wch: 6 }, { wch: 12 }, { wch: 24 }, { wch: 18 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'ChiaDoi');
  XLSX.writeFile(wb, 'ket-qua-chia-doi.xlsx');
}

export function exportSecretSantaExcel(pairs: SecretSantaPair[]): void {
  const rows = pairs.map((pair, idx) => ({
    STT: idx + 1,
    'Mã người tặng': pair.giver.code,
    'Người tặng': pair.giver.name,
    'Phòng ban tặng': pair.giver.department,
    'Mã người nhận': pair.receiver.code,
    'Người nhận': pair.receiver.name,
    'Phòng ban nhận': pair.receiver.department,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 24 },
    { wch: 16 },
    { wch: 14 },
    { wch: 24 },
    { wch: 16 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'SecretSanta');
  XLSX.writeFile(wb, 'secret-santa-mat.xlsx');
}
