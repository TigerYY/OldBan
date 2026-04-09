import ExcelJS from 'exceljs'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'

const projectRoot = process.cwd()
const inputCsvPath = path.join(projectRoot, '监控表.csv')
const outDir = path.join(projectRoot, 'templates')
const outPath = path.join(outDir, '护理监测模板.xlsx')

function parseCsv(text) {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .filter(Boolean)
  return lines.map((line) => line.split(','))
}

function setHeaderRow(ws, rowNumber) {
  const row = ws.getRow(rowNumber)
  row.font = { bold: true }
  row.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
  row.height = 22
}

function applyGrid(ws, maxRow, maxCol) {
  for (let r = 1; r <= maxRow; r++) {
    for (let c = 1; c <= maxCol; c++) {
      const cell = ws.getCell(r, c)
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      }
      if (!cell.alignment) {
        cell.alignment = { vertical: 'middle', wrapText: true }
      }
    }
  }
}

function mergeSameModuleCells(ws, startRow, endRow, col) {
  let r = startRow
  while (r <= endRow) {
    const v = String(ws.getCell(r, col).value ?? '').trim()
    if (!v) {
      r++
      continue
    }

    let r2 = r
    while (r2 + 1 <= endRow) {
      const next = String(ws.getCell(r2 + 1, col).value ?? '').trim()
      if (next !== v) break
      r2++
    }

    if (r2 > r) {
      ws.mergeCells(r, col, r2, col)
      ws.getCell(r, col).alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    }

    r = r2 + 1
  }
}

function setColWidths(ws, widths) {
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w
  })
}

function toRef(col, row) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  if (col <= 26) return `${letters[col - 1]}${row}`
  const first = Math.floor((col - 1) / 26)
  const second = (col - 1) % 26
  return `${letters[first - 1]}${letters[second]}${row}`
}

function addExprRule(ws, ref, formula, argb) {
  ws.addConditionalFormatting({
    ref,
    rules: [
      {
        type: 'expression',
        formulae: [formula],
        style: {
          fill: { type: 'pattern', pattern: 'solid', bgColor: { argb } },
        },
      },
    ],
  })
}

function addBetweenRule(ws, ref, low, high, argb) {
  ws.addConditionalFormatting({
    ref,
    rules: [
      {
        type: 'cellIs',
        operator: 'between',
        formulae: [String(low), String(high)],
        style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb } } },
      },
    ],
  })
}

function addGreaterThanRule(ws, ref, value, argb) {
  ws.addConditionalFormatting({
    ref,
    rules: [
      {
        type: 'cellIs',
        operator: 'greaterThan',
        formulae: [String(value)],
        style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb } } },
      },
    ],
  })
}

function addLessThanRule(ws, ref, value, argb) {
  ws.addConditionalFormatting({
    ref,
    rules: [
      {
        type: 'cellIs',
        operator: 'lessThan',
        formulae: [String(value)],
        style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb } } },
      },
    ],
  })
}

function setListValidation(ws, col, fromRow, toRow, items) {
  const list = `"${items.join(',')}"`
  for (let r = fromRow; r <= toRow; r++) {
    ws.getCell(r, col).dataValidation = {
      type: 'list',
      allowBlank: true,
      showErrorMessage: true,
      errorTitle: '输入不合法',
      error: '请从下拉列表中选择。',
      formulae: [list],
    }
  }
}

async function main() {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'OldBan'
  wb.created = new Date()
  wb.modified = new Date()

  const intro = wb.addWorksheet('使用说明', { views: [{ state: 'frozen', ySplit: 1 }] })
  intro.getColumn(1).width = 90
  intro.getRow(1).height = 28
  intro.getCell('A1').value = '护理监测模板（适老版）'
  intro.getCell('A1').font = { bold: true, size: 18, color: { argb: 'FF111827' } }
  intro.getCell('A1').alignment = { vertical: 'middle' }
  ;[
    '1) “周计划表”：对应原始 CSV 结构，适合每周快速填写与打印。',
    '2) “日记录(结构化)”：用于长期留存与自动预警；建议每天填一行。',
    '3) 血压/心率：早 7:00–9:00 与晚 19:00–21:00 两次；收缩压>140 或 舒张压<60 会高亮。',
    '4) 血糖：空腹、三餐后2h、睡前 5 时点；10–13 mmol/L 显示为安全区；>13 会提示。',
    '5) 夜间起夜：推荐在 “夜间起夜(时间轴)” 记录完整日期时间，自动计算最长连续睡眠时长。',
    '6) 用药打勾：用 ☐/☑ 选择。',
  ].forEach((t, idx) => {
    const row = idx + 2
    intro.getCell(row, 1).value = t
    intro.getCell(row, 1).font = { size: 13, color: { argb: 'FF111827' } }
    intro.getCell(row, 1).alignment = { wrapText: true }
    intro.getRow(row).height = 20
  })

  const csvText = await readFile(inputCsvPath, 'utf8')
  const csv = parseCsv(csvText)

  const weekly = wb.addWorksheet('周计划表', { views: [{ state: 'frozen', ySplit: 1, xSplit: 2 }] })
  const maxCol = Math.max(...csv.map((r) => r.length))
  csv.forEach((row, idx) => {
    const r = idx + 1
    for (let c = 1; c <= maxCol; c++) {
      weekly.getCell(r, c).value = row[c - 1] ?? ''
    }
  })

  setColWidths(weekly, [18, 34, 16, 16, 16, 16, 16, 16, 16])
  setHeaderRow(weekly, 1)
  weekly.getRow(1).height = 26
  weekly.getColumn(1).alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
  weekly.getColumn(2).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
  for (let c = 3; c <= 9; c++) {
    weekly.getColumn(c).alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
  }
  weekly.getRow(2).height = 22
  mergeSameModuleCells(weekly, 2, csv.length, 1)
  applyGrid(weekly, csv.length, 9)

  const daily = wb.addWorksheet('日记录(结构化)', { views: [{ state: 'frozen', ySplit: 1 }] })
  daily.columns = [
    { header: '日期', key: 'date', width: 12 },
    { header: '早压收缩', key: 'bp_am_sys', width: 10 },
    { header: '早压舒张', key: 'bp_am_dia', width: 10 },
    { header: '早晨心率', key: 'bp_am_hr', width: 10 },
    { header: '晚压收缩', key: 'bp_pm_sys', width: 10 },
    { header: '晚压舒张', key: 'bp_pm_dia', width: 10 },
    { header: '睡前心率', key: 'bp_pm_hr', width: 10 },
    { header: '空腹血糖', key: 'bg_fasting', width: 10 },
    { header: '早后2h', key: 'bg_bf_2h', width: 10 },
    { header: '午后2h', key: 'bg_lu_2h', width: 10 },
    { header: '晚后2h', key: 'bg_dn_2h', width: 10 },
    { header: '睡前血糖', key: 'bg_bed', width: 10 },
    { header: '用药：阿卡(早)', key: 'm_acarb_bf', width: 12 },
    { header: '用药：阿卡(午)', key: 'm_acarb_lu', width: 12 },
    { header: '用药：阿卡(晚)', key: 'm_acarb_dn', width: 12 },
    { header: '用药：维格(早)', key: 'm_vilda_am', width: 12 },
    { header: '用药：维格(晚)', key: 'm_vilda_pm', width: 12 },
    { header: '用药：米拉(早)', key: 'm_mira_am', width: 12 },
    { header: '19:00后饮水(ml)', key: 'water_1900', width: 14 },
    { header: '白天排尿(次)', key: 'urine_day', width: 12 },
    { header: '起夜(次)', key: 'urine_night', width: 10 },
    { header: '大便情况', key: 'stool', width: 16 },
    { header: '最长连续睡眠(分)', key: 'sleep_longest', width: 16 },
    { header: '精神状态', key: 'mood', width: 10 },
    { header: '异常症状', key: 'symptoms', width: 16 },
    { header: '家属备注', key: 'note', width: 22 },
    { header: '脉压差(早)', key: 'pp_am', width: 12 },
    { header: '脉压差(晚)', key: 'pp_pm', width: 12 },
    { header: '血糖MAX', key: 'bg_max', width: 10 },
    { header: '预警', key: 'alert', width: 14 },
    { header: '连续3天>13提醒', key: 'bg3d', width: 18 },
  ]
  setHeaderRow(daily, 1)
  daily.getRow(1).height = 26

  const dataRows = 180
  for (let i = 0; i < dataRows; i++) {
    const r = i + 2
    daily.getCell(r, 13).value = '☐'
    daily.getCell(r, 14).value = '☐'
    daily.getCell(r, 15).value = '☐'
    daily.getCell(r, 16).value = '☐'
    daily.getCell(r, 17).value = '☐'
    daily.getCell(r, 18).value = '☐'

    daily.getCell(r, 27).value = { formula: `IF(AND(ISNUMBER(B${r}),ISNUMBER(C${r})),B${r}-C${r},"")` }
    daily.getCell(r, 28).value = { formula: `IF(AND(ISNUMBER(E${r}),ISNUMBER(F${r})),E${r}-F${r},"")` }
    daily.getCell(r, 29).value = { formula: `MAX(H${r}:L${r})` }
    daily.getCell(r, 30).value = {
      formula: `IF(OR(U${r}>=4,W${r}<180,AA${r}>60,AB${r}>60),"红色预警","")`,
    }
    if (r >= 4) {
      daily.getCell(r, 31).value = {
        formula: `IF(AND(COUNTA(AC${r - 2}:AC${r})=3,MIN(AC${r - 2}:AC${r})>13),"黄色提醒","")`,
      }
    }
  }

  const moodCol = 24
  const symptomsCol = 25
  const checkboxCols = [13, 14, 15, 16, 17, 18]
  setListValidation(daily, moodCol, 2, dataRows + 1, ['好', '一般', '差'])
  setListValidation(daily, symptomsCol, 2, dataRows + 1, ['无', '头晕', '尿痛', '胸闷', '乏力', '其他'])
  checkboxCols.forEach((c) => setListValidation(daily, c, 2, dataRows + 1, ['☐', '☑']))

  const bpAmSysRef = `B2:B${dataRows + 1}`
  const bpPmSysRef = `E2:E${dataRows + 1}`
  const bpAmDiaRef = `C2:C${dataRows + 1}`
  const bpPmDiaRef = `F2:F${dataRows + 1}`

  addGreaterThanRule(daily, bpAmSysRef, 140, 'FFFFC7CE')
  addGreaterThanRule(daily, bpPmSysRef, 140, 'FFFFC7CE')
  addLessThanRule(daily, bpAmDiaRef, 60, 'FFFFC7CE')
  addLessThanRule(daily, bpPmDiaRef, 60, 'FFFFC7CE')

  const bgRef = `H2:L${dataRows + 1}`
  addBetweenRule(daily, bgRef, 10, 13, 'FFC6EFCE')
  addGreaterThanRule(daily, bgRef, 13, 'FFFFF4CC')
  addLessThanRule(daily, bgRef, 10, 'FFDBEAFE')

  addGreaterThanRule(daily, `U2:U${dataRows + 1}`, 3, 'FFFFC7CE')
  addLessThanRule(daily, `W2:W${dataRows + 1}`, 180, 'FFFFC7CE')
  addGreaterThanRule(daily, `AA2:AB${dataRows + 1}`, 60, 'FFFFC7CE')
  addExprRule(daily, `AD2:AD${dataRows + 1}`, '=$AE2="红色预警"', 'FFFFC7CE')
  addExprRule(daily, `AF2:AF${dataRows + 1}`, '=$AF2="黄色提醒"', 'FFFFF4CC')

  daily.getColumn(1).numFmt = 'yyyy-mm-dd'
  for (let c = 2; c <= daily.columns.length; c++) {
    daily.getColumn(c).alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
  }
  daily.getColumn(22).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
  daily.getColumn(26).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }

  applyGrid(daily, dataRows + 1, daily.columns.length)

  const nocturia = wb.addWorksheet('夜间起夜(时间轴)', { views: [{ state: 'frozen', ySplit: 1 }] })
  nocturia.columns = [
    { header: '日期', key: 'd', width: 12 },
    { header: '睡前时间(日期时间)', key: 'bed', width: 20 },
    { header: '起夜1(日期时间)', key: 't1', width: 20 },
    { header: '起夜2(日期时间)', key: 't2', width: 20 },
    { header: '起夜3(日期时间)', key: 't3', width: 20 },
    { header: '起夜4(日期时间)', key: 't4', width: 20 },
    { header: '起夜5(日期时间)', key: 't5', width: 20 },
    { header: '起夜6(日期时间)', key: 't6', width: 20 },
    { header: '起床时间(日期时间)', key: 'wake', width: 20 },
    { header: '起夜次数', key: 'cnt', width: 10 },
    { header: '最长连续睡眠(分)', key: 'max', width: 16 },
  ]
  setHeaderRow(nocturia, 1)
  nocturia.getRow(1).height = 26

  const nRows = 180
  for (let i = 0; i < nRows; i++) {
    const r = i + 2
    nocturia.getCell(r, 1).numFmt = 'yyyy-mm-dd'
    for (let c = 2; c <= 9; c++) {
      nocturia.getCell(r, c).numFmt = 'yyyy-mm-dd hh:mm'
    }

    const times = ['C', 'D', 'E', 'F', 'G', 'H', 'I']
    const present = times.map((col) => `IF(ISNUMBER(${col}${r}),1,0)`).join('+')
    nocturia.getCell(r, 10).value = { formula: present }

    const diffs = []
    diffs.push(`IF(AND(ISNUMBER(B${r}),ISNUMBER(C${r})),(C${r}-B${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(C${r}),ISNUMBER(D${r})),(D${r}-C${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(D${r}),ISNUMBER(E${r})),(E${r}-D${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(E${r}),ISNUMBER(F${r})),(F${r}-E${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(F${r}),ISNUMBER(G${r})),(G${r}-F${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(G${r}),ISNUMBER(H${r})),(H${r}-G${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(H${r}),ISNUMBER(I${r})),(I${r}-H${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(I${r}),ISNUMBER(J${r})),(J${r}-I${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(H${r}),ISNUMBER(J${r})),(J${r}-H${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(G${r}),ISNUMBER(J${r})),(J${r}-G${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(F${r}),ISNUMBER(J${r})),(J${r}-F${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(E${r}),ISNUMBER(J${r})),(J${r}-E${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(D${r}),ISNUMBER(J${r})),(J${r}-D${r})*1440,0)`)
    diffs.push(`IF(AND(ISNUMBER(C${r}),ISNUMBER(J${r})),(J${r}-C${r})*1440,0)`)
    nocturia.getCell(r, 11).value = { formula: `MAX(${diffs.join(',')})` }
  }

  addGreaterThanRule(nocturia, `J2:J${nRows + 1}`, 3, 'FFFFC7CE')
  addLessThanRule(nocturia, `K2:K${nRows + 1}`, 180, 'FFFFC7CE')
  applyGrid(nocturia, nRows + 1, nocturia.columns.length)

  await mkdir(outDir, { recursive: true })
  await wb.xlsx.writeFile(outPath)

  process.stdout.write(`Generated: ${outPath}\n`)
}

main().catch((err) => {
  process.stderr.write(`${err?.stack || err}\n`)
  process.exitCode = 1
})
