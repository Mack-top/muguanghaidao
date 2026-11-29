# -*- coding: utf-8 -*-
"""生成《暮光海岛 · 启动画面与 UI 美术返修单》工作簿（总览 + 美术 + 前端 + 策划）。"""
import os
from datetime import date

try:
    import openpyxl
except ImportError:
    import subprocess, sys
    subprocess.check_call([sys.executable, "-m", "pip", "install", "--quiet", "openpyxl>=3.1.0"])
    import openpyxl

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.utils import get_column_letter


def xl_color(css_hex: str) -> str:
    value = css_hex.removeprefix("#").upper()
    if len(value) != 6:
        raise ValueError(f"Expected #RRGGBB, got: {css_hex}")
    return "FF" + value


XL_DARK = xl_color("#375623")
XL_MAIN = xl_color("#548235")
XL_LIGHT = xl_color("#E2EFDA")
XL_GREY = xl_color("#F2F2F2")
XL_BORDER = xl_color("#BFBFBF")
XL_WHITE = xl_color("#FFFFFF")
XL_RED_BG = xl_color("#FFC7CE")
XL_RED_FG = xl_color("#9C0006")
XL_YEL_BG = xl_color("#FFEB9C")
XL_YEL_FG = xl_color("#9C6500")
XL_GRN_BG = xl_color("#C6EFCE")
XL_GRN_FG = xl_color("#006100")
XL_BLU_BG = xl_color("#DDEBF7")

thin = Side(style="thin", color=XL_BORDER)
medium = Side(style="medium", color=XL_DARK)
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)

F_TITLE = Font(name="微软雅黑", size=16, bold=True, color=XL_WHITE)
F_LABEL = Font(name="微软雅黑", size=10, bold=True, color="FF333333")
F_VAL = Font(name="微软雅黑", size=10, color="FF1A1A1A")
F_HEAD = Font(name="微软雅黑", size=10, bold=True, color=XL_WHITE)
F_BODY = Font(name="微软雅黑", size=10, color="FF1A1A1A")
F_SMALL = Font(name="微软雅黑", size=9, color="FF595959")
F_SECTION = Font(name="微软雅黑", size=11, bold=True, color=XL_DARK)

FILL_TITLE = PatternFill("solid", fgColor=XL_DARK)
FILL_HEAD = PatternFill("solid", fgColor=XL_MAIN)
FILL_LABEL = PatternFill("solid", fgColor=XL_GREY)
FILL_SUM = PatternFill("solid", fgColor=XL_LIGHT)

AL_C = Alignment(horizontal="center", vertical="center", wrap_text=True)
AL_L = Alignment(horizontal="left", vertical="center", wrap_text=True)
AL_LT = Alignment(horizontal="left", vertical="top", wrap_text=True)

TODAY = date(2026, 11, 30)
BUILD = "version 2548"
ENV_TXT = "本地 Web 研究环境（DEMO 模式，离线账号模拟；资源走 127.0.0.1 镜像）"
SCOPE_TXT = "启动画面与 UI 美术（启动链路首屏 / 加载反馈 / 场景与角色美术 / 合规文本 / 多机型适配）"

# ---------------- 单据数据 ----------------
# (编号, 类型, 优先级, 检查项, 现状与问题, 验收标准, 建议处理, 协办, 状态)
ART_ROWS = [
    ("ART-01", "确认", "—", "logo 完整显示",
     "五种尺寸实测（390×844 / 375×667 / 360×780 / 430×932 / 768×1024）「暮光海岛」logo 四角均在画面内，无裁切、无溢出。",
     "任意手机与平板比例下，logo 完整可见且不被屏幕边缘切边。",
     "维持现状，纳入每次资源替换后的回归项。", "—", "已验证"),
    ("ART-02", "确认", "—", "logo 描边与立体层次",
     "描边、外发光、投影三层关系清晰，边缘无明显锯齿与毛边。",
     "100% 与 200% 放大下边缘干净，压缩后不出现噪点。",
     "维持；后续换分辨率时不要用低清源图缩放。", "—", "已验证"),
    ("ART-03", "确认", "—", "logo 装饰元素位置",
     "顶部蘑菇、幽灵装饰与文字相对位置稳定，未互相遮挡。",
     "装饰不压字、不缺角，四边留白均匀。",
     "维持；若出多语言版本需重新校位。", "—", "已验证"),
    ("ART-04", "确认", "—", "版本号视觉层级",
     "右上角「2548」字号小、不抢主视觉，位置在安全区内。",
     "可读但不与 logo 争夺视觉焦点。",
     "维持；建议固化为右上角距边 12px、透明度不高于 60%。", "前端", "已验证"),
    ("ART-05", "优化", "P2", "平板比例上下填充过渡",
     "768×1024（4:3）下，场景卡上下出现近黑填充带，与草地画面交界为硬边，观感偏“贴片”。",
     "非手机比例下背景过渡自然，不出现明显硬边。",
     "背景层加 8%～12% 高度自上而下渐隐；或将填充色改为深墨绿，贴近场景压暗色。", "前端", "待处理"),
    ("ART-06", "确认", "—", "场景与角色色调统一",
     "草地、角色、道具处于同一套低饱和暖绿＋棕色调内，未见跳脱色差。",
     "画面无明显色温不一致区域。",
     "维持；新增素材沿用现有色板。", "—", "已验证"),
    ("ART-07", "确认", "—", "主角造型完整",
     "主角（蘑菇鸟）五官、帽饰、翅膀细节在 390 宽下清晰可辨，无缺件。",
     "主体无糊边、无穿模、无缺色块。",
     "维持。", "—", "已验证"),
    ("ART-08", "确认", "—", "场景道具精度",
     "收音机、大蘑菇、骨头等道具边缘锐利，与主角精度匹配。",
     "道具放大后不糊，与原画精度一致。",
     "维持；新增道具沿用同一 DPI 规范。", "—", "已验证"),
    ("ART-09", "确认", "—", "前景装饰层次",
     "草花、星星、音符分属不同前后层，未遮挡角色视觉重心。",
     "前景装饰不压主体，前后关系清楚。",
     "维持。", "—", "已验证"),
    ("ART-10", "确认", "—", "光影方向一致",
     "角色投影朝右下，与草地高光方向一致，未出现矛盾光源。",
     "全场景光源方向统一。",
     "维持；新增元素沿用右下主光源。", "—", "已验证"),
    ("ART-11", "确认", "—", "整体风格统一",
     "手绘卡通风贯穿 logo、场景、角色，未见混入写实或扁平风格素材。",
     "不出现风格断层。",
     "维持。", "—", "已验证"),
    ("ART-12", "确认", "—", "进度条底板与填充对比",
     "深色底板＋亮绿填充，两端圆角一致，填充未溢出；满格时底板仍可辨识。",
     "填充与底板的对比度不低于 3:1。",
     "维持；如后续改色需重新测对比度。", "前端", "已验证"),
    ("ART-13", "确认", "—", "弹层标题栏样式统一",
     "「提示」标题栏的圆角、描边、字重与游戏内其他系统弹层一致。",
     "同类弹层共用一套标题栏样式。",
     "维持；内容区补齐后（见 GD-01）需复核整体版式。", "策划", "已验证"),
    ("ART-14", "优化", "P2", "底部合规文字可读性",
     "360 宽窄屏下四行资质信息字号已接近可读下限，深底＋浅灰字的对比偏弱，缩略看易糊成一片。",
     "主流机型上不放大即可读清编号。",
     "统一最小字号不小于 10px 等效；提高文字不透明度或加深底色对比，行距保持 1.4 以上。", "前端", "待处理"),
]

FE_ROWS = [
    ("FE-01", "确认", "—", "首屏出现时间",
     "本地环境实测 6 秒内已完成 logo 与加载态渲染；首屏资源全部走本地镜像。",
     "≤5 秒出现品牌画面（真机 4G 口径另行复测）。",
     "本地达标；真机复测时关注首屏资源体积与加载优先级。", "—", "已验证"),
    ("FE-02", "确认", "—", "加载文案与进度条对齐",
     "「正在加载资源」水平居中，与进度条间距均匀，五种宽度下均未偏移。",
     "任意宽度下文案居中、间距一致。",
     "维持。", "—", "已验证"),
    ("FE-03", "确认", "—", "「连接中..」位置",
     "状态文字位于角色上方，不遮挡角色面部，字号与整体协调。",
     "状态提示不遮挡画面主体。",
     "维持；若后续改为居中弹层需重新评估遮挡。", "美术", "已验证"),
    ("FE-04", "待复核", "P1", "小字号文本清晰度",
     "Web 环境字体走浏览器渲染，与真机微信 WebView 的字体回退、canvas 缩放比存在差异，本轮无法给出等价结论。",
     "真机放大 300% 后笔画不粘连、不发虚。",
     "在微信开发者工具/真机按同一屏复测；若真机偏糊，优先排查 canvas 缩放比与字体回退链。", "美术", "待处理"),
    ("FE-05", "确认", "—", "刘海屏安全区",
     "Web 环境按视口渲染，顶部版本号与底部合规信息均落在安全区内，未被圆角遮挡。",
     "真机刘海与圆角不遮挡关键信息。",
     "维持；真机需再核一次 safeArea 适配。", "—", "已验证"),
    ("FE-06", "确认", "—", "多比例无裁切拉伸",
     "375×667 / 390×844 / 360×780 / 430×932 / 768×1024 五种尺寸均等比缩放，无拉伸变形、无元素越界。",
     "等比适配，元素比例不失真。",
     "维持；建议把 4:3 平板比例纳入常规回归矩阵。", "美术", "已验证"),
    ("FE-07", "待复核", "P1", "可点击热区",
     "Web 环境点击走浏览器事件，无法等价反映微信原生热区尺寸，本轮未量取。",
     "关闭/确认类可点元素不小于 44×44。",
     "真机用开发者工具量取；若弹层当前只支持点空白关闭，建议补显式关闭按钮（见 GD-01）。", "策划", "待处理"),
    ("FE-08", "确认", "—", "窗口尺寸变化自适应",
     "拖动窗口尺寸后 UI 等比重排，未出现重叠、越界或错位。",
     "resize 后布局立即正确。",
     "维持。", "—", "已验证"),
    ("FE-09", "优化", "P2", "加载停滞缺少超时反馈",
     "进度条长期停在近满格，界面没有“仍在连接服务器”的状态说明，也没有重试入口，用户无法判断是卡死还是等待。",
     "停滞超过 15 秒应有明确状态文案或可重试入口。",
     "loading 层增加状态机文案（加载资源 → 连接服务器 → 连接失败可重试），并暴露重试按钮。", "策划", "待处理"),
    ("FE-10", "确认", "—", "研究环境诊断入口",
     "左上角「显示日志」为 Web 研究环境注入的控制台入口，非游戏原生 UI。",
     "正式包中不出现该按钮。",
     "无需处理，仅作记录，验收时忽略。", "—", "已验证"),
]

GD_ROWS = [
    ("GD-01", "缺陷", "P0", "提示弹层内容为空",
     "弹层只显示标题「提示」与「点击空白区域关闭页面」，内容区没有文案或插图，视觉上像一个未完成的空框；触发点在 _onAllMrCellAniComplete → _setCloseTips，疑内容为服务端/配置下发。",
     "弹层打开时必有可读内容；无内容则不应在该时机弹出。",
     "确认提示内容来源（配置表或服务端下发）；本期若不需要，改为不弹或延后弹；同时补显式关闭按钮，不要只靠点空白。", "美术、前端", "待处理"),
    ("GD-02", "确认", "—", "健康游戏忠告",
     "四句忠告完整、居中排版、行距合理，五种尺寸下均未被裁切或挤压。",
     "文案与版署要求逐字一致。",
     "维持；法规口径变更时同步更新。", "—", "已验证"),
    ("GD-03", "确认", "—", "资质信息齐全",
     "底部四行资质信息（ISBN、批文号、出版单位与版号、著作权人）齐全，五种尺寸下均完整显示。",
     "四项信息完整，且与版号文件一致。",
     "维持；建议与版号文件逐字核对一次编号，避免 OCR 或录入偏差。", "—", "已验证"),
    ("GD-04", "确认", "—", "错别字与断行",
     "抽查启动画面全部文案，未见错别字；长编号断行位置合理，未出现断词或溢出容器。",
     "无错字、无断词、无文字溢出。",
     "文案后续改动后回归此项。", "前端", "已验证"),
    ("GD-05", "确认", "—", "音画与骨骼动画范围",
     "本轮仅验收渲染，未做音画同步与骨骼动画表现验收；Web 环境已完成 Spine wasm 初始化，无骨骼报错。",
     "音画同步另行专项验收。",
     "单独立项，不纳入本返修单范围。", "—", "已验证"),
]

SHEETS = [
    ("美术", "美术", "ART", ART_ROWS, "主美 / UI 美术"),
    ("前端", "前端", "FE", FE_ROWS, "客户端前端"),
    ("策划", "策划", "GD", GD_ROWS, "主策 / 文案"),
]


def build_role_sheet(wb, sheet_name, role, code, rows, owner_title):
    ws = wb.create_sheet(sheet_name)
    ws.sheet_view.showGridLines = False
    widths = {"A": 10, "B": 10, "C": 7, "D": 8, "E": 17, "F": 34, "G": 28, "H": 28, "I": 8, "J": 8, "K": 17}
    for col, w in widths.items():
        ws.column_dimensions[col].width = w

    last_col = 11  # K

    # ---- 标题区 ----
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=last_col)
    c = ws.cell(row=1, column=1, value=f"暮光海岛 · 启动画面与 UI 美术返修单（{role}）")
    c.font = F_TITLE
    c.fill = FILL_TITLE
    c.alignment = AL_C
    ws.row_dimensions[1].height = 36
    for col in range(1, last_col + 1):
        ws.cell(row=1, column=col).fill = FILL_TITLE

    # ---- 抬头区（第 2、3 行）----
    ws.row_dimensions[2].height = 22
    ws.row_dimensions[3].height = 34

    def label(row, col, text):
        cell = ws.cell(row=row, column=col, value=text)
        cell.font = F_LABEL
        cell.fill = FILL_LABEL
        cell.alignment = AL_C
        cell.border = BOX

    def value(row, c1, c2, text, align=AL_L):
        if c2 > c1:
            ws.merge_cells(start_row=row, start_column=c1, end_row=row, end_column=c2)
        cell = ws.cell(row=row, column=c1, value=text)
        cell.font = F_VAL
        cell.alignment = align
        for col in range(c1, c2 + 1):
            ws.cell(row=row, column=col).border = BOX

    label(2, 1, "单据编号")
    value(2, 2, 3, f"{code}-BATCH-01", AL_C)
    label(2, 4, "提出日期")
    value(2, 5, 5, TODAY.strftime("%Y-%m-%d"), AL_C)
    label(2, 6, "构建版本")
    value(2, 7, 7, BUILD, AL_C)
    label(2, 8, "主责角色")
    value(2, 9, 11, owner_title, AL_C)

    label(3, 1, "验收范围")
    value(3, 2, 5, SCOPE_TXT)
    label(3, 6, "验收环境")
    value(3, 7, 11, ENV_TXT)

    # ---- 表头（第 4 行）----
    headers = ["序号", "编号", "类型", "优先级", "检查项", "现状与问题", "验收标准", "建议处理", "协办", "状态", "处理说明"]
    hdr_row = 4
    ws.row_dimensions[hdr_row].height = 30
    for i, h in enumerate(headers, start=1):
        cell = ws.cell(row=hdr_row, column=i, value=h)
        cell.font = F_HEAD
        cell.fill = FILL_HEAD
        cell.alignment = AL_C
        cell.border = Border(left=thin, right=thin, top=thin, bottom=medium)

    # ---- 数据区 ----
    first_data = hdr_row + 1
    for idx, r in enumerate(rows):
        row = first_data + idx
        code, typ, pri, item, cur, std, fix, coop, status = r
        ws.cell(row=row, column=1, value=idx + 1)
        ws.cell(row=row, column=2, value=code)
        ws.cell(row=row, column=3, value=typ)
        ws.cell(row=row, column=4, value=pri)
        ws.cell(row=row, column=5, value=item)
        ws.cell(row=row, column=6, value=cur)
        ws.cell(row=row, column=7, value=std)
        ws.cell(row=row, column=8, value=fix)
        ws.cell(row=row, column=9, value=coop)
        ws.cell(row=row, column=10, value=status)
        ws.cell(row=row, column=11, value="")
        for col in range(1, last_col + 1):
            cell = ws.cell(row=row, column=col)
            cell.border = BOX
            cell.font = F_BODY
            if col in (1, 2, 3, 4, 9, 10):
                cell.alignment = AL_C
            elif col == 5:
                cell.alignment = AL_LT
                cell.font = Font(name="微软雅黑", size=10, bold=True, color="FF1A1A1A")
            else:
                cell.alignment = AL_LT

    last_data = first_data + len(rows) - 1

    # ---- 数据验证 ----
    dv_type = DataValidation(type="list", formula1='"缺陷,优化,确认,待复核"', allow_blank=True, showDropDown=False)
    dv_pri = DataValidation(type="list", formula1='"P0,P1,P2,—"', allow_blank=True, showDropDown=False)
    dv_status = DataValidation(type="list", formula1='"待处理,处理中,已修复,已验证,不修"', allow_blank=True, showDropDown=False)
    for dv, col in ((dv_type, "C"), (dv_pri, "D"), (dv_status, "J")):
        ws.add_data_validation(dv)
        dv.add(f"{col}{first_data}:{col}{last_data}")

    # ---- 条件格式 ----
    ws.conditional_formatting.add(
        f"J{first_data}:J{last_data}",
        CellIsRule(operator="equal", formula=['"待处理"'], fill=PatternFill("solid", fgColor=XL_YEL_BG), font=Font(color=XL_YEL_FG, bold=True)))
    ws.conditional_formatting.add(
        f"J{first_data}:J{last_data}",
        CellIsRule(operator="equal", formula=['"处理中"'], fill=PatternFill("solid", fgColor=XL_BLU_BG)))
    ws.conditional_formatting.add(
        f"J{first_data}:J{last_data}",
        CellIsRule(operator="equal", formula=['"已验证"'], fill=PatternFill("solid", fgColor=XL_GRN_BG), font=Font(color=XL_GRN_FG)))
    ws.conditional_formatting.add(
        f"J{first_data}:J{last_data}",
        CellIsRule(operator="equal", formula=['"不修"'], fill=PatternFill("solid", fgColor=XL_GRN_BG), font=Font(color=XL_GRN_FG)))
    ws.conditional_formatting.add(
        f"C{first_data}:C{last_data}",
        CellIsRule(operator="equal", formula=['"缺陷"'], fill=PatternFill("solid", fgColor=XL_RED_BG), font=Font(color=XL_RED_FG, bold=True)))
    ws.conditional_formatting.add(
        f"D{first_data}:D{last_data}",
        CellIsRule(operator="equal", formula=['"P0"'], font=Font(color=XL_RED_FG, bold=True)))

    # ---- 汇总行 ----
    sum_row = last_data + 2
    ws.row_dimensions[sum_row].height = 24
    ws.merge_cells(start_row=sum_row, start_column=1, end_row=sum_row, end_column=3)
    ws.cell(row=sum_row, column=1, value="本单条目数").font = F_LABEL
    ws.cell(row=sum_row, column=1).alignment = AL_C
    ws.cell(row=sum_row, column=4, value=f"=COUNTA($B${first_data}:$B${last_data})")

    ws.merge_cells(start_row=sum_row, start_column=5, end_row=sum_row, end_column=5)
    ws.cell(row=sum_row, column=5, value="待处理").font = F_LABEL
    ws.cell(row=sum_row, column=5).alignment = AL_C
    ws.cell(row=sum_row, column=6, value=f'=COUNTIF($J${first_data}:$J${last_data},"待处理")')

    ws.cell(row=sum_row, column=7, value="已完成").font = F_LABEL
    ws.cell(row=sum_row, column=7).alignment = AL_C
    ws.cell(row=sum_row, column=8, value=f'=COUNTIF($J${first_data}:$J${last_data},"已验证")+COUNTIF($J${first_data}:$J${last_data},"不修")')

    ws.cell(row=sum_row, column=9, value="完成率").font = F_LABEL
    ws.cell(row=sum_row, column=9).alignment = AL_C
    ws.cell(row=sum_row, column=10, value=f'=IF(OR($D${sum_row}=0,$D${sum_row}=""),"",$H${sum_row}/$D${sum_row})')
    ws.cell(row=sum_row, column=10).number_format = "0%"
    ws.cell(row=sum_row, column=11, value="")

    for col in range(1, last_col + 1):
        cell = ws.cell(row=sum_row, column=col)
        cell.fill = FILL_SUM
        cell.border = Border(left=thin, right=thin, top=medium, bottom=thin)
        if col in (4, 6, 8, 10):
            cell.alignment = AL_C
            cell.font = Font(name="微软雅黑", size=11, bold=True, color=XL_DARK)

    # ---- 签字栏 ----
    sign_row = sum_row + 2
    ws.row_dimensions[sign_row].height = 30
    sign_items = [("提出人", 1, 2), ("主责确认", 4, 5), ("复核", 7, 8), ("完成日期", 10, 11)]
    for text, c1, c2 in sign_items:
        if c2 > c1:
            ws.merge_cells(start_row=sign_row, start_column=c1, end_row=sign_row, end_column=c2)
        cell = ws.cell(row=sign_row, column=c1, value=text)
        cell.font = F_LABEL
        cell.alignment = AL_C
        for col in range(c1, c2 + 1):
            cc = ws.cell(row=sign_row, column=col)
            cc.border = Border(left=thin, right=thin, top=thin, bottom=thin)

    note_row = sign_row + 1
    ws.merge_cells(start_row=note_row, start_column=1, end_row=note_row, end_column=last_col)
    ws.cell(row=note_row, column=1,
            value="填写说明：类型分「缺陷 / 优化 / 确认 / 待复核」；优先级 P0（阻断，当日处理）＞ P1（本周）＞ P2（随版本）；处理完成后把状态改为「已修复」，复核通过改「已验证」，确认不处理改「不修」并在处理说明写明原因。").font = F_SMALL
    ws.cell(row=note_row, column=1).alignment = AL_L

    # ---- 视图与打印 ----
    ws.freeze_panes = f"A{first_data}"
    ws.auto_filter.ref = f"A{hdr_row}:K{last_data}"
    ws.print_area = f"A1:K{note_row}"
    ws.print_title_rows = f"1:{hdr_row}"
    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.print_options.horizontalCentered = True

    return ws, first_data, last_data


def build_overview(wb):
    ws = wb.create_sheet("总览", 0)
    ws.sheet_view.showGridLines = False
    widths = {"A": 14, "B": 16, "C": 10, "D": 8, "E": 8, "F": 8, "G": 9, "H": 10, "I": 11, "J": 11}
    for col, w in widths.items():
        ws.column_dimensions[col].width = w

    ws.merge_cells("A1:J1")
    c = ws["A1"]
    c.value = "暮光海岛 · 启动画面与 UI 美术返修单（总览）"
    c.font = F_TITLE
    c.fill = FILL_TITLE
    c.alignment = AL_C
    ws.row_dimensions[1].height = 36
    for col in range(1, 11):
        ws.cell(row=1, column=col).fill = FILL_TITLE

    ws.merge_cells("A2:J2")
    ws["A2"].value = f"提出日期 {TODAY.strftime('%Y-%m-%d')}　|　构建 {BUILD}　|　29 项验收条目拆为三份返修单，按主责角色分发，跨角色事项在「协办」列标注"
    ws["A2"].font = F_SMALL
    ws["A2"].alignment = AL_L
    ws.row_dimensions[2].height = 20

    # 一、拆分口径
    ws.merge_cells("A4:J4")
    ws["A4"].value = "一、拆分口径"
    ws["A4"].font = F_SECTION
    ws["A4"].alignment = AL_L
    ws.row_dimensions[4].height = 24

    ws.merge_cells("A5:J5")
    ws["A5"].value = ("原则：一项只落一张单，按「谁能直接改」定主责，避免互相推诿；跨角色依赖写进协办列，协办方不重复计数。"
                      "美术单负责画面资产与视觉表现，前端单负责渲染、适配与交互实现，策划单负责内容、合规与流程决策。")
    ws["A5"].font = F_BODY
    ws["A5"].alignment = AL_LT
    ws.row_dimensions[5].height = 32

    # 二、概览表
    ws.merge_cells("A7:J7")
    ws["A7"].value = "二、三份单执行概览"
    ws["A7"].font = F_SECTION
    ws["A7"].alignment = AL_L
    ws.row_dimensions[7].height = 24

    head_row = 8
    heads = ["单据", "主责角色", "条目数", "缺陷", "优化", "确认", "待复核", "待处理", "已完成", "完成率"]
    ws.row_dimensions[head_row].height = 28
    for i, h in enumerate(heads, start=1):
        cell = ws.cell(row=head_row, column=i, value=h)
        cell.font = F_HEAD
        cell.fill = FILL_HEAD
        cell.alignment = AL_C
        cell.border = Border(left=thin, right=thin, top=thin, bottom=medium)

    meta = [("美术", "主美 / UI 美术", 5, 18), ("前端", "客户端前端", 5, 14), ("策划", "主策 / 文案", 5, 9)]
    start = head_row + 1
    for i, (sheet, owner, r1, r2) in enumerate(meta):
        row = start + i
        b = f"'{sheet}'!$B${r1}:$B${r2}"
        c = f"'{sheet}'!$C${r1}:$C${r2}"
        j = f"'{sheet}'!$J${r1}:$J${r2}"
        vals = [
            f"{sheet}返修单", owner,
            f"=COUNTA({b})",
            f'=COUNTIF({c},"缺陷")',
            f'=COUNTIF({c},"优化")',
            f'=COUNTIF({c},"确认")',
            f'=COUNTIF({c},"待复核")',
            f'=COUNTIF({j},"待处理")',
            f'=COUNTIF({j},"已验证")+COUNTIF({j},"不修")',
        ]
        for col, v in enumerate(vals, start=1):
            cell = ws.cell(row=row, column=col, value=v)
            cell.font = F_BODY
            cell.border = BOX
            cell.alignment = AL_C if col != 2 else AL_L
        rate = ws.cell(row=row, column=10, value=f'=IF(OR($C{row}=0,$C{row}=""),"",$I{row}/$C{row})')
        rate.number_format = "0%"
        rate.font = F_BODY
        rate.border = BOX
        rate.alignment = AL_C

    total_row = start + len(meta)
    ws.cell(row=total_row, column=1, value="合计")
    ws.cell(row=total_row, column=2, value="三个角色")
    for col in range(3, 10):
        letter = get_column_letter(col)
        ws[f"{letter}{total_row}"] = f"=SUM({letter}{start}:{letter}{total_row - 1})"
    ws[f"J{total_row}"] = f'=IF(OR($C{total_row}=0,$C{total_row}=""),"",$I{total_row}/$C{total_row})'
    ws[f"J{total_row}"].number_format = "0%"
    for col in range(1, 11):
        cell = ws.cell(row=total_row, column=col)
        cell.fill = FILL_SUM
        cell.border = Border(left=thin, right=thin, top=medium, bottom=thin)
        cell.font = Font(name="微软雅黑", size=10, bold=True, color=XL_DARK)
        cell.alignment = AL_C if col != 2 else AL_L

    # 三、优先级定义
    p_start = total_row + 2
    ws.merge_cells(start_row=p_start, start_column=1, end_row=p_start, end_column=10)
    ws.cell(row=p_start, column=1, value="三、优先级定义").font = F_SECTION
    ws.cell(row=p_start, column=1).alignment = AL_L
    ws.row_dimensions[p_start].height = 24

    ph = p_start + 1
    ws.merge_cells(start_row=ph, start_column=2, end_row=ph, end_column=7)
    ws.merge_cells(start_row=ph, start_column=8, end_row=ph, end_column=10)
    for c1, text in ((1, "优先级"), (2, "定义"), (8, "响应时限")):
        cell = ws.cell(row=ph, column=c1, value=text)
        cell.font = F_HEAD
        cell.fill = FILL_HEAD
        cell.alignment = AL_C
    for col in range(1, 11):
        ws.cell(row=ph, column=col).border = BOX
        ws.cell(row=ph, column=col).fill = FILL_HEAD

    prio = [
        ("P0", "阻断验收或对外可见的空洞、明显错误，不修不能上线", "当日处理，修完立即复核"),
        ("P1", "影响体验或存在不确定性，需要在真机复核后才可定论", "本周内给出结论"),
        ("P2", "观感与细节优化，不影响功能可用性", "随下个版本"),
        ("—", "已核验通过的确认项，仅作归档", "无需处理"),
    ]
    for i, (p, d, t) in enumerate(prio):
        row = ph + 1 + i
        ws.merge_cells(start_row=row, start_column=2, end_row=row, end_column=7)
        ws.merge_cells(start_row=row, start_column=8, end_row=row, end_column=10)
        ws.cell(row=row, column=1, value=p).font = Font(name="微软雅黑", size=10, bold=True, color=XL_RED_FG if p == "P0" else "FF1A1A1A")
        ws.cell(row=row, column=2, value=d).font = F_BODY
        ws.cell(row=row, column=8, value=t).font = F_BODY
        for col in range(1, 11):
            cell = ws.cell(row=row, column=col)
            cell.border = BOX
            cell.alignment = AL_C if col == 1 or col >= 8 else AL_L

    # 四、处理流程
    f_start = ph + len(prio) + 2
    ws.merge_cells(start_row=f_start, start_column=1, end_row=f_start, end_column=10)
    ws.cell(row=f_start, column=1, value="四、处理流程").font = F_SECTION
    ws.cell(row=f_start, column=1).alignment = AL_L
    ws.row_dimensions[f_start].height = 24

    steps = [
        "1. 分发：主策把三张单分别发给主美、客户端负责人、本人；协办列涉及的角色同步知会。",
        "2. 认领：主责在 1 个工作日内确认条目成立与否，不成立的把状态改「不修」并写明原因，不要直接删行。",
        "3. 处理：修完把状态改「已修复」，在处理说明里写修复方式与涉及资源/文件。",
        "4. 复核：由提出方按「验收标准」列复验，通过改「已验证」；不通过退回「处理中」。",
        "5. 收口：总览页的完成率由三张单自动汇总，P0 全部「已验证」方可进入下一轮功能验收。",
    ]
    for i, s in enumerate(steps):
        row = f_start + 1 + i
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=10)
        ws.cell(row=row, column=1, value=s).font = F_BODY
        ws.cell(row=row, column=1).alignment = AL_LT
        ws.row_dimensions[row].height = 20

    # 五、边界
    b_start = f_start + len(steps) + 2
    ws.merge_cells(start_row=b_start, start_column=1, end_row=b_start, end_column=10)
    ws.cell(row=b_start, column=1, value="五、口径与边界").font = F_SECTION
    ws.cell(row=b_start, column=1).alignment = AL_L

    notes = [
        "证据来源：本地 Web 研究环境实测（http://127.0.0.1:9235/acceptance.html），多分辨率截图存于 web_run/shots/。",
        "本轮不覆盖：登录后玩法、游戏内各系统界面、音效音频、真实支付与广告。",
        "Web 环境无法等价结论的两项（小字号清晰度、点击热区）标为「待复核」，须在微信开发者工具/真机上复测。",
        "编号规则：ART=美术，FE=前端，GD=策划；编号固定，返修过程中不要变更，便于跨轮次对照。",
    ]
    for i, s in enumerate(notes):
        row = b_start + 1 + i
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=10)
        ws.cell(row=row, column=1, value=s).font = F_SMALL
        ws.cell(row=row, column=1).alignment = AL_LT
        ws.row_dimensions[row].height = 18

    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    return ws


def main():
    wb = Workbook()
    wb.remove(wb.active)

    for sheet_name, role, code, rows, owner in SHEETS:
        build_role_sheet(wb, sheet_name, role, code, rows, owner)

    build_overview(wb)
    wb.properties.title = "暮光海岛 UI 美术返修单"

    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "暮光海岛_UI美术返修单.xlsx")
    wb.save(out)
    print("saved:", out)
    print("sheets:", wb.sheetnames)


if __name__ == "__main__":
    main()
