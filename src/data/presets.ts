import type { EventPreset, Participant, Prize } from '../types';

function makeParticipants(rows: Array<[string, string, string, number?]>): Participant[] {
  return rows.map(([code, name, department, weight = 1], idx) => ({
    id: `p-${code.toLowerCase()}-${idx}`,
    code,
    name,
    department,
    weight,
    active: true,
  }));
}

function makePrizes(
  prefix: string,
  rows: Array<[string, string, number, number, string]>
): Prize[] {
  return rows.map(([tier, name, totalQuantity, batchSize, description], idx) => ({
    id: `${prefix}-prize-${idx}`,
    tier,
    name,
    totalQuantity,
    remainingQuantity: totalQuantity,
    batchSize,
    description,
  }));
}

export const BUILT_IN_PRESETS: EventPreset[] = [
  {
    id: 'preset-yep-2026',
    name: 'Tiệc Tất Niên Công Ty (YEP 2026)',
    eventTitle: 'YEAR END PARTY 2026',
    eventSubtitle: 'Chương trình Bốc Thăm Trúng Thưởng Toàn Công Ty',
    theme: 'gala',
    builtIn: true,
    updatedAt: '2026-12-29T00:00:00.000Z',
    participants: makeParticipants([
      ['NV001', 'Nguyễn Minh Tuấn', 'Kỹ thuật'],
      ['NV002', 'Trần Thị Thu Hà', 'Kinh doanh'],
      ['NV003', 'Lê Hoàng Nam', 'Marketing'],
      ['NV004', 'Phạm Ngọc Ánh', 'Thiết kế'],
      ['NV005', 'Võ Đức Anh', 'HCNS'],
      ['NV006', 'Đặng Thanh Thảo', 'Kỹ thuật'],
      ['NV007', 'Bùi Quốc Bảo', 'Kinh doanh'],
      ['NV008', 'Hồ Mỹ Linh', 'Marketing'],
      ['NV009', 'Ngô Gia Huy', 'Thiết kế'],
      ['NV010', 'Dương Kim Ngân', 'HCNS'],
      ['NV011', 'Phan Văn Khoa', 'Kỹ thuật'],
      ['NV012', 'Huỳnh Bảo Trâm', 'Kinh doanh'],
      ['NV013', 'Trương Hữu Phước', 'Marketing'],
      ['NV014', 'Vũ Thị Mai Phương', 'Thiết kế'],
      ['NV015', 'Lý Nhật Quang', 'Kỹ thuật'],
      ['NV016', 'Đinh Thùy Dương', 'HCNS'],
      ['NV017', 'Tạ Minh Khôi', 'Kinh doanh'],
      ['NV018', 'Đỗ Lan Anh', 'Marketing'],
      ['NV019', 'Mai Trọng Nghĩa', 'Kỹ thuật'],
      ['NV020', 'Cao Ngọc Diệp', 'Thiết kế'],
      ['NV021', 'Lương Tấn Phát', 'Kinh doanh'],
      ['NV022', 'Trịnh Hải Yến', 'HCNS'],
      ['NV023', 'Chu Anh Dũng', 'Kỹ thuật'],
      ['NV024', 'Nguyễn Khánh Vy', 'Marketing'],
    ]),
    prizes: makePrizes('yep', [
      ['Giải Đặc Biệt', 'MacBook Air M4 13"', 1, 1, 'Phần thưởng cao nhất đêm tiệc'],
      ['Giải Nhất', 'Tai nghe AirPods Pro', 2, 1, 'Dành cho 2 nhân viên may mắn'],
      ['Giải Nhì', 'Bàn phím cơ Custom', 3, 1, 'Layout 75% không dây cao cấp'],
      ['Giải Ba', 'Voucher mua sắm 1.000.000đ', 5, 2, 'Áp dụng toàn hệ thống'],
      ['Khuyến Khích', 'Bình giữ nhiệt Logo Cty', 10, 5, 'Quà lưu niệm YEP 2026'],
    ]),
  },
  {
    id: 'preset-office-daily',
    name: 'Họp Team Hằng Ngày (Văn Phòng)',
    eventTitle: 'QUAY MAY MẮN TEAM',
    eventSubtitle: 'Chọn người thuyết trình, trực nhật & mini-game văn phòng',
    theme: 'office',
    builtIn: true,
    updatedAt: '2026-12-29T00:00:00.000Z',
    participants: makeParticipants([
      ['T01', 'Minh Khang', 'Frontend'],
      ['T02', 'Thảo Vy', 'Backend'],
      ['T03', 'Hoàng Long', 'QA'],
      ['T04', 'Phương Nghi', 'UI/UX'],
      ['T05', 'Đức Thắng', 'PM'],
      ['T06', 'Lan Chi', 'Frontend'],
      ['T07', 'Quốc Việt', 'Backend'],
      ['T08', 'Gia Hân', 'QA'],
      ['T09', 'Anh Tú', 'DevOps'],
      ['T10', 'Thanh Trúc', 'Data'],
    ]),
    prizes: makePrizes('office', [
      ['Nhiệm vụ 1', 'Khao cả team trà sữa 🧋', 1, 1, 'Tài trợ chiều thứ Sáu'],
      ['Nhiệm vụ 2', 'Mở màn thuyết trình Daily', 2, 1, 'Tóm tắt sprint trong 3 phút'],
      ['Phần thưởng', 'Miễn trực nhật 1 tuần', 2, 1, 'Đặc quyền nhân phẩm tốt'],
      ['Mini-game', 'Voucher cà phê 50.000đ', 4, 2, 'Đổi tại quán dưới sảnh'],
    ]),
  },
  {
    id: 'preset-tet-lixi',
    name: 'Bốc Lì Xì Khai Xuân',
    eventTitle: 'LÌ XÌ KHAI XUÂN 2027',
    eventSubtitle: 'Vạn Sự Như Ý — An Khang Thịnh Vượng',
    theme: 'tet',
    builtIn: true,
    updatedAt: '2026-12-29T00:00:00.000Z',
    participants: makeParticipants([
      ['LX01', 'Nguyễn Văn An', 'Kinh doanh'],
      ['LX02', 'Trần Thị Bình', 'Kế toán'],
      ['LX03', 'Lê Minh Châu', 'Marketing'],
      ['LX04', 'Phạm Quốc Đạt', 'Kỹ thuật'],
      ['LX05', 'Võ Thu Giang', 'HCNS'],
      ['LX06', 'Đặng Gia Hưng', 'Kỹ thuật'],
      ['LX07', 'Bùi Bảo Khánh', 'Thiết kế'],
      ['LX08', 'Hồ Mỹ Lệ', 'Kinh doanh'],
      ['LX09', 'Ngô Tấn Lộc', 'Kỹ thuật'],
      ['LX10', 'Dương Thảo My', 'Marketing'],
      ['LX11', 'Phan Hải Nam', 'Kinh doanh'],
      ['LX12', 'Huỳnh Tâm Như', 'Kế toán'],
      ['LX13', 'Trương Gia Phúc', 'Thiết kế'],
      ['LX14', 'Vũ Kiều Oanh', 'HCNS'],
      ['LX15', 'Lý Đức Thịnh', 'Kỹ thuật'],
      ['LX16', 'Đỗ Xuân Trang', 'Marketing'],
    ]),
    prizes: makePrizes('tet', [
      ['Lộc Đại Phát', 'Lì xì 1.000.000đ', 1, 1, 'Khai xuân rực rỡ'],
      ['Lộc Phát Tài', 'Lì xì 500.000đ', 3, 1, 'Tài lộc dồi dào'],
      ['Lộc Như Ý', 'Lì xì 200.000đ', 6, 3, 'Công việc hanh thông'],
      ['Lộc Vui Vẻ', 'Lì xì 100.000đ', 6, 3, 'Cả năm bình an'],
    ]),
  },
];

export function clonePreset(preset: EventPreset): EventPreset {
  return {
    ...preset,
    participants: preset.participants.map((p) => ({ ...p })),
    prizes: preset.prizes.map((pr) => ({ ...pr })),
  };
}
