# -*- coding: utf-8 -*-
"""生成注音数据 data/pinyin.js
用法：python tools/build_pinyin.py
依赖：pip install pypinyin
说明：以 pypinyin 为基础，叠加古诗文多音字、通假字、异体字的语境读音与提示。
"""
import json, re, sys
from pypinyin import pinyin as pyfunc, Style

TEXTS_PATH = "data/texts.js"
OUT_PATH = "data/pinyin.js"

def is_cjk(ch):
    return "\u3400" <= ch <= "\u9fff" or "\uf900" <= ch <= "\ufaff"

def load_texts():
    raw = open(TEXTS_PATH, encoding="utf-8").read().split("=", 1)[1].strip().rstrip(";")
    return json.loads(raw)

def split_sentences(lines):
    out, para = [], 0
    for line in lines or []:
        text = str(line or "").strip()
        if not text or re.fullmatch(r"[…·.\s]+", text):
            continue
        para += 1
        for part in re.findall(r"[^。！？；]+[。！？；]*", text):
            s = part.strip()
            if s:
                out.append((para, s))
    return out

def display_text(t):
    sents = split_sentences(t.get("lines") or [t.get("text", "")])
    out = []
    for i, (para, s) in enumerate(sents):
        if i:
            out.append("\n\n" if para != sents[i - 1][0] else "\n")
        out.append(s)
    return "".join(out)

# ---------------- 单字默认读音（整篇统一修正） ----------------
# 这些字在本题库文本中基本只有一种读法，或 pypinyin 的默认读法系统性出错
CHAR_FIX = {
    "不": "bù", "一": "yī", "子": "zǐ", "得": "dé", "卜": "bǔ",
    "鲜": "xiǎn", "尽": "jìn", "处": "chǔ", "曲": "qū",
    "曾": "zēng", "没": "mò", "应": "yìng", "还": "huán",
    "为": "wéi", "夫": "fú", "朝": "zhāo", "裳": "cháng",
}

# 整篇统一附加的提示（不改变读音，只补充说明）
CHAR_NOTES = {
    "涂": "通“途”，道路",
    "颁": "通“斑”，斑白、花白",
    "蚤": "通“早”",
    "葢": "“盖”的异体字",
    "殀": "通“夭”，短命、早死",
    "絜": "通“洁”，洁净",
    "恌": "通“佻”，轻佻",
    "愬": "通“诉”，诉说",
}

# ---------------- 多字语境规则 ----------------
# 短语 -> (拼音, {短语内第几个汉字: 提示})；按短语长度从长到短匹配，先匹配先锁定
P = {}

def R(phrase, py, notes=None):
    P[phrase] = (py, notes or {})

# —— 为：默认 wéi，以下读 wèi ——
R("为人谋", "wèi rén móu", {0: "替、给"})
R("何为", "hé wèi", {1: "为什么、为何"})
R("为长者", "wèi zhǎng zhě", {0: "替、给"})
R("为不用", "wèi bù yòng", {0: "因为"})
R("为是哉", "wèi shì zāi", {0: "因为、为了"})
R("吾不为是", "wú bù wèi shì", {2: "因为、为了"})
R("为肥甘", "wèi féi gān", {0: "因为、为了"})
R("抑为采色", "yì wèi cǎi sè", {1: "因为、为了"})
R("为我愿", "wèi wǒ yuàn", {0: "替"})
R("为余", "wèi yú", {0: "替"})
R("为公子", "wèi gōng zǐ", {0: "替、给"})
R("之为恸", "zhī wèi tòng", {1: "为了"})
R("而谁为", "ér shuí wèi", {2: "为了谁"})
R("为之歌", "wèi zhī gē", {0: "给、为（他）"})
R("学者为己", "xué zhě wèi jǐ", {2: "为了"})
R("学者为人", "xué zhě wèi rén", {2: "为了别人、做给人看"})
R("相为言", "xiāng wèi yán", {1: "替、给"})
R("为之不芳", "wèi zhī bù fāng", {0: "因为、为此"})

# —— 夫：默认 fú（发语词、远指代词、句末语气词），以下读 fū ——
R("夫人朝夕", "fú rén zhāo xī", {0: "那、那些"})
R("非夫人", "fēi fú rén", {1: "那、那个"})
R("夫子", "fū zǐ")
R("大夫", "dà fū")
R("夫人", "fū rén")
R("农夫", "nóng fū")
R("丈夫", "zhàng fū")
R("一夫", "yī fū")
R("仆夫", "pú fū")
R("夫妇", "fū fù")

# —— 朝：默认 zhāo（早晨），以下读 cháo ——
R("退朝", "tuì cháo")
R("于朝", "yú cháo")
R("之朝", "zhī cháo")
R("来朝", "lái cháo")
R("朝诸侯", "cháo zhū hóu")
R("朝秦楚", "cháo qín chǔ")

# —— 为王：以下读 wàng ——
R("王天下", "wàng tiān xià", {0: "称王、统治天下"})
R("则王乎", "zé wàng hū", {1: "称王（行王道）"})
R("可以王矣", "kě yǐ wàng yǐ", {2: "称王"})
R("保民而王", "bǎo mín ér wàng", {3: "称王"})
R("足以王矣", "zú yǐ wàng yǐ", {2: "称王"})
R("之不王", "zhī bù wàng", {2: "称王（前一个“王”读 wáng）"})
R("不王者", "bù wàng zhě", {1: "称王"})
R("政而王", "zhèng ér wàng", {2: "称王"})
R("以齐王", "yǐ qí wàng", {2: "称王天下"})
R("言王若易然", "yán wàng ruò yì rán", {1: "称王"})

# —— 道：以下读 dǎo，通“导” ——
R("道之以政", "dǎo zhī yǐ zhèng", {0: "通“导”，引导"})
R("道之以德", "dǎo zhī yǐ dé", {0: "通“导”，引导"})
R("道千乘之国", "dǎo qiān shèng zhī guó", {0: "通“导”，治理、引导"})
R("使道", "shǐ dǎo", {1: "通“导”，疏导"})
R("道夫先路", "dǎo fú xiān lù", {0: "通“导”，引导"})

# —— 乐 ——
R("钟鼓乐之", "zhōng gǔ lè zhī", {2: "使动用法：使她快乐（不读 yuè）"})
R("乐国", "lè guó")
R("乐水", "yào shuǐ", {0: "喜爱（不读 lè）"})
R("乐山", "yào shān", {0: "喜爱（不读 lè）"})
R("典乐", "diǎn yuè", {1: "音乐"})
R("如乐何", "rú yuè hé", {1: "音乐、礼乐"})
R("大师乐", "tài shī yuè", {2: "音乐"})
R("乐其可知", "yuè qí kě zhī", {0: "音乐"})
R("不图为乐", "bù tú wéi yuè", {3: "音乐"})
R("成于乐", "chéng yú yuè", {2: "音乐"})
R("乐正", "yuè zhèng", {0: "音乐"})
R("乐云乐云", "yuè yún yuè yún", {0: "音乐", 2: "音乐"})
R("比音而乐之", "bǐ yīn ér yuè zhī", {3: "演奏、使成乐章"})
R("谓之乐", "wèi zhī yuè", {2: "音乐"})
R("乐者", "yuè zhě", {0: "音乐"})
R("乐和民声", "yuè hé mín shēng", {0: "音乐"})
R("礼乐", "lǐ yuè")
R("乐胜则流", "yuè shèng zé liú", {0: "音乐"})
R("乐文同", "yuè wén tóng", {0: "音乐"})
R("乐由中出", "yuè yóu zhōng chū", {0: "音乐"})
R("大乐必易", "dà yuè bì yì", {1: "音乐"})
R("《乐》", "yuè", {0: "音乐、乐经"})
R("周乐", "zhōu yuè", {1: "音乐"})
R("他乐", "tā yuè", {1: "音乐"})
R("雅乐", "yǎ yuè", {1: "正乐"})

# —— 好 ——
R("人之好我", "rén zhī hào wǒ", {2: "喜爱"})
R("好犯上", "hào fàn shàng", {0: "喜好"})
R("好作乱", "hào zuò luàn", {0: "喜好"})
R("好礼", "hào lǐ", {0: "喜好"})
R("好之者", "hào zhī zhě", {0: "喜爱"})
R("好学", "hào xué", {0: "喜好"})
R("好古", "hào gǔ", {0: "喜好"})
R("好仁", "hào rén", {0: "喜好"})
R("好知", "hào zhì", {0: "喜好", 1: "通“智”，聪明"})
R("好信", "hào xìn", {0: "喜好"})
R("好直", "hào zhí", {0: "喜好"})
R("好勇", "hào yǒng", {0: "喜好"})
R("好刚", "hào gāng", {0: "喜好"})
R("不好学", "bù hào xué", {1: "喜好"})
R("好问", "hào wèn", {0: "喜好"})
R("好善", "hào shàn", {0: "喜爱"})
R("好修", "hào xiū", {0: "喜好"})
R("好朋", "hào péng", {0: "喜好"})
R("好射", "hào shè", {0: "喜好"})
R("好蔽美", "hào bì měi", {0: "喜好"})
R("好其人", "hào qí rén", {0: "敬爱、爱好"})
R("好治不病", "hào zhì bù bìng", {0: "喜好"})
R("好恶", "hào wù", {0: "喜爱", 1: "厌恶"})

# —— 恶 ——
R("恶乎", "wū hū", {0: "何、哪里（读 wū）"})
R("彼恶知之", "bǐ wū zhī zhī", {1: "怎么、哪里（读 wū）"})
R("所恶", "suǒ wù", {1: "厌恶（读 wù）"})
R("恶之欲其死", "wù zhī yù qí sǐ", {0: "厌恶（读 wù）"})
R("恶紫之夺朱也", "wù zǐ zhī duó zhū yě", {0: "厌恶（读 wù）"})
R("恶郑声", "wù zhèng shēng", {0: "厌恶（读 wù）"})
R("恶利口", "wù lì kǒu", {0: "厌恶（读 wù）"})
R("非恶其声", "fēi wù qí shēng", {1: "厌恶（读 wù）"})
R("其所恶者", "qí suǒ wù zhě", {2: "厌恶（读 wù）"})
R("恶其佻巧", "wù qí tiāo qiǎo", {0: "厌恶（读 wù）"})

# —— 说 ——
R("不亦说乎", "bù yì yuè hū", {2: "通“悦”，喜悦"})
R("王说曰", "wáng yuè yuē", {1: "通“悦”，高兴"})
R("说怿女美", "yuè yì rǔ měi", {0: "通“悦”，喜爱", 2: "通“汝”，你（指彤管）"})
R("犹可说也", "yóu kě tuō yě", {2: "通“脱”，解脱"})
R("不可说也", "bù kě tuō yě", {2: "通“脱”，解脱"})
R("户说", "hù shuì", {1: "劝说（读 shuì）"})
R("说操筑", "yuè cāo zhù", {0: "指傅说（yuè），殷高宗贤相"})
R("说难", "shuì nán", {0: "游说（读 shuì）"})
R("说之", "yuè zhī", {0: "通“悦”，喜欢"})

# —— 知：通“智” ——
R("是知也", "shì zhì yě", {1: "通“智”，智慧"})
R("焉得知", "yān dé zhì", {2: "通“智”，智慧"})
R("知者利仁", "zhì zhě lì rén", {0: "通“智”，聪明、有智慧"})
R("知者乐水", "zhì zhě yào shuǐ", {0: "通“智”，聪明、有智慧"})
R("知者动", "zhì zhě dòng", {0: "通“智”，聪明、有智慧"})
R("知者乐", "zhì zhě lè", {0: "通“智”，聪明、有智慧"})
R("知者不惑", "zhì zhě bù huò", {0: "通“智”，聪明、有智慧"})
R("知者不失人", "zhì zhě bù shī rén", {0: "通“智”，聪明、有智慧"})
R("问知", "wèn zhì", {1: "通“智”，智慧"})
R("可谓知矣", "kě wèi zhì yǐ", {2: "通“智”，聪明"})
R("武仲之知", "wǔ zhòng zhī zhì", {3: "通“智”，智慧"})
R("大知也", "dà zhì yě", {1: "通“智”，智慧"})
R("小知", "xiǎo zhì", {1: "通“智”，才智"})
R("大知", "dà zhì", {1: "通“智”，才智"})
R("知效一官", "zhì xiào yī guān", {0: "通“智”，才智"})
R("知明", "zhì míng", {0: "通“智”，见识明达"})

# —— 女：通“汝” ——
R("女为君子儒", "rǔ wéi jūn zǐ rú", {0: "通“汝”，你"})
R("吾语女", "wú yù rǔ", {1: "告诉（读 yù）", 2: "通“汝”，你"})
R("诲女知之乎", "huì rǔ zhī zhī hū", {1: "通“汝”，你"})
R("女奚不曰", "rǔ xī bù yuē", {0: "通“汝”，你"})
R("女闻六言六蔽", "rǔ wén liù yán liù bì", {0: "通“汝”，你"})
R("女为《周南》", "rǔ wéi zhōu nán", {0: "通“汝”，你"})
R("匪女之为美", "fěi rǔ zhī wéi měi", {1: "通“汝”，你", 3: "是、算作（读 wéi）"})
R("三岁贯女", "sān suì guàn rǔ", {3: "通“汝”，你"})
R("逝将去女", "shì jiāng qù rǔ", {0: "通“誓”，发誓", 3: "通“汝”，你"})
R("女以予为", "rǔ yǐ yú wéi", {0: "通“汝”，你"})
R("女与回也孰愈", "rǔ yǔ huí yě shú yù", {0: "通“汝”，你"})
R("吾与女弗如也", "wú yǔ rǔ fú rú yě", {2: "通“汝”，你"})
R("女，器也", "rǔ qì yě", {0: "通“汝”，你"})
R("子语", "zǐ yù", {1: "告诉（读 yù）"})
R("不可以语上", "bù kě yǐ yù shàng", {3: "告诉（读 yù）"})
R("可以语上", "kě yǐ yù shàng", {2: "告诉（读 yù）"})
R("语人曰", "yù rén yuē", {0: "告诉（读 yù）"})

# —— 弟：通“悌” ——
R("孝弟", "xiào tì", {1: "通“悌”，敬爱兄长"})

# —— 见：通“现” ——
R("爱而不见", "ài ér bù xiàn", {3: "通“现”，出现"})
R("莫见乎隐", "mò xiàn hū yǐn", {1: "通“现”，显现"})

# —— 亡：通“无” ——
R("则亡", "zé wú", {1: "通“无”，没有"})

# —— 食 ——
R("一箪食", "yī dān sì", {2: "名词，饭食（读 sì）"})
R("箪食", "dān sì", {1: "名词，饭食（读 sì）"})
R("疏食", "shū sì", {1: "名词，饭食（读 sì）"})
R("粢食", "zī sì", {1: "饭食（读 sì）"})

# —— 与：句末语气词，通“欤” ——
R("其为仁之本与", "qí wéi rén zhī běn yú", {5: "通“欤”，句末语气词"})
R("其斯之谓与", "qí sī zhī wèi yú", {4: "通“欤”，句末语气词"})
R("师愈与", "shī yù yú", {2: "通“欤”，句末语气词"})
R("非邦也与", "fēi bāng yě yú", {3: "通“欤”，句末语气词"})
R("之者与", "zhī zhě yú", {2: "通“欤”，句末语气词"})
R("非与", "fēi yú", {1: "通“欤”，句末语气词"})
R("立也与", "lì yě yú", {2: "通“欤”，句末语气词"})
R("衅钟与", "xìn zhōng yú", {2: "通“欤”，句末语气词"})
R("独何与", "dú hé yú", {2: "通“欤”，句末语气词"})
R("快于心与", "kuài yú xīn yú", {3: "通“欤”，句末语气词"})
R("闻与", "wén yú", {1: "通“欤”，句末语气词"})
R("口与", "kǒu yú", {1: "通“欤”，句末语气词"})
R("体与", "tǐ yú", {1: "通“欤”，句末语气词"})
R("目与", "mù yú", {1: "通“欤”，句末语气词"})
R("耳与", "ěr yú", {1: "通“欤”，句末语气词"})
R("前与", "qián yú", {1: "通“欤”，句末语气词"})
R("甚与", "shèn yú", {1: "通“欤”，句末语气词"})
R("不足为与", "bù zú wéi yú", {3: "通“欤”，句末语气词"})
R("不足法与", "bù zú fǎ yú", {3: "通“欤”，句末语气词"})
R("大知也与", "dà zhì yě yú", {3: "通“欤”，句末语气词"})
R("适志与", "shì zhì yú", {2: "通“欤”，句末语气词"})
R("胡蝶与", "hú dié yú", {2: "通“欤”，句末语气词"})
R("为周与", "wéi zhōu yú", {2: "通“欤”，句末语气词"})
R("之徒与", "zhī tú yú", {2: "通“欤”，句末语气词"})
R("而谁与", "ér shuí yú", {2: "通“欤”，句末语气词"})
R("多学而识之者与", "duō xué ér zhì zhī zhě yú", {3: "通“志”，记住（读 zhì）", 5: "通“欤”，句末语气词"})
R("于予与", "yú yú yú", {2: "语气词，读 yú"})

# —— 度 ——
R("度，然后知长短", "duó rán hòu zhī cháng duǎn", {0: "衡量（读 duó）"})
R("王请度之", "wáng qǐng duó zhī", {2: "忖度、衡量（读 duó）"})

# —— 间 ——
R("立有间", "lì yǒu jiàn", {2: "一会儿（读 jiàn）"})
R("谁能间之", "shuí néng jiàn zhī", {2: "离间（读 jiàn）"})

# —— 强 ——
R("强恕而行", "qiǎng shù ér xíng", {0: "勉强（读 qiǎng）"})
R("强为之名", "qiǎng wéi zhī míng", {0: "勉强（读 qiǎng）"})

# —— 共 ——
R("众星共之", "zhòng xīng gǒng zhī", {2: "通“拱”，环绕"})

# —— 重 ——
R("重穋", "chóng lù", {0: "先种后熟的谷（读 chóng）"})
R("重之以修能", "chóng zhī yǐ xiū néng", {0: "加上（读 chóng）"})
R("重华", "chóng huá", {0: "舜的名号（读 chóng）"})

# —— 少 ——
R("少皞", "shào hào", {0: "少皞氏，古帝名（读 shào）"})
R("少康", "shào kāng", {0: "夏王名（读 shào）"})

# —— 乘 ——
R("万乘", "wàn shèng", {1: "车辆计数单位（读 shèng）"})
R("千乘", "qiān shèng", {1: "车辆计数单位（读 shèng）"})
R("百乘", "bǎi shèng", {1: "车辆计数单位（读 shèng）"})
R("十乘", "shí shèng", {1: "车辆计数单位（读 shèng）"})
R("《乘》", "shèng", {0: "晋国史书名（读 shèng）"})

# —— 数 ——
R("数化", "shuò huà", {0: "屡次（读 shuò）"})
R("数数然", "shuò shuò rán", {0: "急切追求的样子（读 shuò）"})
R("数罟", "cù gǔ", {0: "密、细密（读 cù）"})
R("不可胜数", "bù kě shēng shǔ", {2: "尽（读 shēng）", 3: "计数（读 shǔ）"})
R("不可胜食", "bù kě shēng shí", {2: "尽（读 shēng）"})

# —— 属 ——
R("奔属", "bēn zhǔ", {1: "跟随（读 zhǔ）"})

# —— 汤 ——
R("汤汤", "shāng shāng", {0: "水流大而急的样子（读 shāng）"})

# —— 被 ——
R("被之僮僮", "bì zhī tóng tóng", {0: "通“髲”，假发、首饰（读 bì）"})
R("被之祁祁", "bì zhī qí qí", {0: "通“髲”，假发、首饰（读 bì）"})
R("被服", "pī fú", {0: "通“披”，穿戴"})

# —— 率 ——
R("万民之率", "wàn mín zhī shuài", {3: "表率（读 shuài）"})

# —— 饮、畜、冠、雨、风 ——
R("饮余马", "yìn yú mǎ", {0: "使……饮水（读 yìn）"})
R("畜妻子", "xù qī zǐ", {0: "养活（读 xù）"})
R("冠者", "guàn zhě", {0: "行过冠礼的成年人（读 guàn）"})
R("之冠也", "zhī guàn yě", {1: "行冠礼（读 guàn）"})
R("高余冠", "gāo yú guān", {2: "帽子（读 guān）"})
R("雨雪", "yù xuě", {0: "下（雪），动词（读 yù）"})
R("风乎舞雩", "fèng hū wǔ yú", {0: "吹风、乘凉（读 fèng）；一说通“讽”，歌咏"})

# —— 比 ——
R("比及", "bì jí", {0: "等到（读 bì）"})

# —— 和 ——
R("臣和", "chén hè", {1: "应和（读 hè）"})
R("相和", "xiāng hè", {1: "应和（读 hè）"})

# —— 参、差 ——
R("参乎", "shēn hū", {0: "曾参，孔子弟子（读 shēn）"})
R("曾参", "zēng shēn", {1: "曾参，孔子弟子（读 shēn）"})
R("莫差", "mò chā", {1: "差错（读 chā）"})

# —— 传 ——
R("《易大传》", "yì dà zhuàn", {2: "传记、传注（读 zhuàn）"})
R("《易传》", "yì zhuàn", {1: "传记、传注（读 zhuàn）"})
R("于传有之", "yú zhuàn yǒu zhī", {1: "古代典籍、传记（读 zhuàn）"})
R("经传", "jīng zhuàn")

# —— 分 ——
R("之分", "zhī fèn")
R("大分", "dà fèn", {1: "分际、界限（读 fèn）"})
R("分亲", "fèn qīn", {0: "名分、等级（读 fèn）"})
R("分职", "fèn zhí", {0: "名分、职分（读 fèn）"})
R("自分", "zì fēn")

# —— 更、几、济、假、角、量 ——
R("更也", "gēng yě", {0: "改正（读 gēng）"})
R("几于道", "jī yú dào", {0: "接近（读 jī）"})
R("济济", "jǐ jǐ", {0: "众多的样子（读 jǐ）"})
R("假哉", "gǔ zāi", {0: "通“嘏”，大、福（读 gǔ）"})
R("来假", "lái gé", {1: "通“格”，至、来（读 gé）"})
R("假日", "jià rì", {0: "借（读 jià）"})
R("角为民", "jué wéi mín", {0: "五音之一（读 jué）"})
R("以量人", "yǐ liáng rén", {1: "衡量、揣度（读 liáng）"})
R("不量凿", "bù liáng záo", {1: "衡量（读 liáng）"})
R("可量也", "kě liáng yě", {1: "估量（读 liáng）"})

# —— 难、宁、省、识、盛、衰、邪、内、有、浪 ——
R("思难", "sī nàn", {1: "祸患、后患（读 nàn）"})
R("顾难", "gù nàn", {1: "祸难（读 nàn）"})
R("宁溘死", "nìng kè sǐ", {0: "宁可（读 nìng）"})
R("宁戚", "nìng qī", {0: "人名，春秋卫国人（读 nìng）"})
R("省不省", "xǐng bù xǐng", {0: "省察、明白（读 xǐng）"})
R("默而识之", "mò ér zhì zhī", {2: "通“志”，记住（读 zhì）"})
R("多学而识之", "duō xué ér zhì zhī", {3: "通“志”，记住（读 zhì）"})
R("杂识志", "zá zhì zhì", {1: "记住（读 zhì）"})
R("盛之", "chéng zhī", {0: "装、盛放（读 chéng）"})
R("粢盛", "zī chéng", {1: "盛在祭器中的谷物（读 chéng）"})
R("等衰", "děng cuī", {1: "等级递减（读 cuī）"})
R("色邪", "sè yé", {1: "通“耶”，疑问语气词"})
R("极邪", "jí yé", {1: "通“耶”，疑问语气词"})
R("上邪", "shàng yé", {1: "通“耶”，感叹语气词"})
R("内交", "nà jiāo", {0: "通“纳”，结交"})
R("十有五", "shí yòu wǔ", {1: "通“又”，用于整数与零数之间"})
R("有六旬", "yòu liù xún", {0: "通“又”，用于整数与零数之间"})
R("有六日", "yòu liù rì", {0: "通“又”，用于整数与零数之间"})
R("浪浪", "láng láng", {0: "水流貌（读 láng）"})

# —— 大：通“太” ——
R("大子", "tài zǐ", {0: "通“太”，太子"})
R("大庙", "tài miào", {0: "通“太”，太庙"})
R("大师", "tài shī", {0: "通“太”，大师即太师，乐官之长"})
R("大皞", "tài hào", {0: "通“太”，大皞氏，古帝名"})
R("大山", "tài shān", {0: "通“太”，太山即泰山"})
R("大公乎", "tài gōng hū", {0: "通“太”，大公即太公"})
R("大羹", "tài gēng", {0: "古祭祀用的肉汁"})

# —— 遗：赠送 ——
R("遗我双鲤鱼", "wèi wǒ shuāng lǐ yú", {0: "赠送（读 wèi）"})
R("欲遗谁", "yù wèi shuí", {1: "赠送（读 wèi）"})
R("善否", "shàn pǐ", {1: "恶、不善（读 pǐ）"})

# —— 其他通假、古今字、异体字提示 ——
R("曾歔欷", "céng xū xī", {0: "乃、屡次（读 céng）"})
R("还走", "xuán zǒu", {0: "通“旋”，回转、掉头（读 xuán）"})
R("六气之辩", "liù qì zhī biàn", {3: "通“变”，变化"})
R("辩乎荣辱", "biàn hū róng rǔ", {0: "通“辨”，分辨"})
R("改错", "gǎi cuò", {1: "通“措”，措施、安放"})
R("离尤", "lí yóu", {0: "通“罹”，遭受"})
R("刑于寡妻", "xíng yú guǎ qī", {0: "通“型”，示范、榜样"})
R("其蚤", "qí zǎo", {1: "通“早”"})
R("改岁", "gǎi suì")
R("吾将反", "wú jiāng fǎn", {2: "通“返”，返回"})
R("反之正", "fǎn zhī zhèng", {0: "通“返”，使……回归"})
R("罔民", "wǎng mín", {0: "通“网”，用罗网捕捉，引申为陷害"})
R("辟土地", "pì tǔ dì", {0: "开拓"})
R("放辟邪侈", "fàng pì xié chǐ", {1: "通“僻”，邪僻"})
R("辟如", "pì rú", {0: "通“譬”，譬如"})
R("机辟", "jī pì", {1: "捕兽的机关"})
R("民可使由之", "mín kě shǐ yóu zhī", {3: "老师据郭店楚简《尊德义》解“由”通“导”，引导"})
R("不可使知之", "bù kě shǐ zhī zhī", {3: "老师新解：“知”通“折”（zhé），断、阻止、制服；此从通行读 zhī"})
R("民免而无耻", "mín miǎn ér wú chǐ", {1: "老师训“免”为离开", 4: "老师读“耻”通“止”"})
R("有耻且格", "yǒu chǐ qiě gé", {1: "老师读“耻”通“止”", 3: "格，来、至"})
R("朝闻道", "zhāo wén dào", {1: "老师主张“闻”训为“达、实现”，不取“知道”义"})
R("格物", "gé wù", {0: "《尔雅》：“格，至也、来也”；此处“格”有来至、推究等解释"})
R("瑟希", "sè xī", {1: "通“稀”，稀疏"})
R("莫春", "mù chūn", {0: "通“暮”，晚春"})
R("小相", "xiǎo xiàng", {1: "赞礼、司仪的官（读 xiàng）"})
R("叶公", "shè gōng", {0: "叶公，楚国叶县尹；“叶”读 shè"})
R("刑罚不中", "xíng fá bù zhòng", {3: "得当（读 zhòng）"})
R("中行", "zhōng xíng", {1: "中道而行（读 xíng）"})
R("久要", "jiǔ yāo", {1: "通“约”，约定"})
R("衣帛", "yì bó", {0: "穿（读 yì，动词）"})
R("塞于", "sè yú", {0: "充满（读 sè）"})
R("公都子", "gōng dū zǐ", {1: "复姓公都；“都”读 dū"})
R("于臭也", "yú xiù yě", {1: "气味（读 xiù）"})
R("中节", "zhòng jié", {0: "符合（读 zhòng）"})
R("不勉而中", "bù miǎn ér zhòng", {3: "符合（读 zhòng）"})
R("从容中道", "cóng róng zhòng dào", {2: "符合（读 zhòng）"})
R("其中，非尔力也", "qí zhòng fēi ěr lì yě", {1: "射中（读 zhòng）"})
R("有闵其苗", "yǒu mǐn qí miáo", {1: "通“悯”，担忧"})
R("安佚", "ān yì", {1: "通“逸”，安逸"})
R("说要誉", "shuō yào yù", {0: "通行本作“非所以要誉”，此处“说”疑为“所”之讹"})
R("薄言", "bó yán", {0: "发语词（读 bó）"})
R("相鼠", "xiàng shǔ", {0: "看、视（读 xiàng）"})
R("言之长", "yán zhī cháng", {2: "长（读 cháng）"})
R("剥枣", "pū zǎo", {0: "通“扑”，扑打（读 pū）"})
R("断壶", "duàn hù", {1: "通“瓠”，葫芦（读 hù）"})
R("亨葵", "pēng kuí", {0: "通“烹”，煮（读 pēng）"})
R("食我农夫", "sì wǒ nóng fū", {0: "给……吃，养活（读 sì）"})
R("义问", "yì wén", {1: "通“闻”，声誉"})
R("无臭", "wú xiù", {1: "气味（读 xiù）"})
R("于昭于天", "wū zhāo yú tiān", {0: "叹词，读 wū"})
R("于！予击石", "wū yú jī shí", {0: "叹词，读 wū"})
R("噍以杀", "jiào yǐ shài", {2: "急促、衰减（读 shài）"})
R("征为事", "zhǐ wéi shì", {0: "五音之一“徵”，读 zhǐ"})
R("成象之谓干", "chéng xiàng zhī wèi qián", {4: "通“乾”，卦名，读 qián"})
R("长顑颔", "cháng kǎn hàn", {0: "长（读 cháng）"})
R("长太息", "cháng tài xī", {0: "长（读 cháng）"})
R("长余佩", "cháng yú pèi", {0: "使……更长（读 cháng）"})
R("而不长", "ér bù cháng", {2: "长久（读 cháng）"})
R("县圃", "xuán pǔ", {0: "通“悬”，县圃，神话中的山名（读 xuán）"})
R("宓妃", "fú fēi", {0: "通“伏”，宓妃即伏羲之女洛神（读 fú）"})
R("释女", "shì rǔ", {1: "通“汝”，你"})
R("盈要", "yíng yāo", {1: "通“腰”"})
R("而要之", "ér yāo zhī", {1: "迎候（读 yāo）"})
R("容长", "róng cháng", {1: "修长、美好（读 cháng）"})
R("干进", "gān jìn", {0: "求取（读 gān）"})
R("咎繇", "gāo yáo", {0: "即皋陶，舜臣；“咎”读 gāo"})
R("抢榆枋", "qiāng yú fāng", {0: "碰、触（读 qiāng）"})
R("旬有五日", "xún yòu wǔ rì", {1: "通“又”，用于整数与零数之间"})
R("不中绳墨", "bù zhòng shéng mò", {1: "符合（读 zhòng）"})
R("不中规矩", "bù zhòng guī jǔ", {1: "符合（读 zhòng）"})
R("中于机辟", "zhòng yú jī pì", {0: "射中、击中（读 zhòng）"})
R("长相忆", "cháng xiāng yì", {0: "长久（读 cháng）", 1: "互相（读 xiāng）"})
R("阻且长", "zǔ qiě cháng", {2: "长（读 cháng）"})
R("长路", "cháng lù", {0: "长（读 cháng）"})
R("将子无怒", "qiāng zǐ wú nù", {0: "愿、请（读 qiāng）"})
R("将仲子", "qiāng zhòng zǐ", {0: "愿、请（读 qiāng）"})
R("渐车", "jiān chē", {0: "浸湿（读 jiān）"})
R("罔极", "wǎng jí", {0: "无、没有"})
R("则罔", "zé wǎng", {1: "迷惑而无所得（通“惘”）"})
R("罔罟", "wǎng gǔ", {0: "通“网”，罗网"})
R("百禄是何", "bǎi lù shì hè", {3: "通“荷”，承受（读 hè）"})
R("要之以礼", "yāo zhī yǐ lǐ", {0: "约束、约定（读 yāo）"})
R("祭足", "zhài zú", {0: "姓氏，读 zhài"})
R("如向矣", "rú xiǎng yǐ", {1: "通“响”，应声而至（读 xiǎng）"})
R("火齐", "huǒ jì", {1: "通“剂”，药剂（读 jì）"})
R("中其声", "zhòng qí shēng", {0: "符合（读 zhòng）"})
R("长用", "cháng yòng", {0: "长久（读 cháng）"})
R("唐都", "táng dū", {1: "人名，西汉方士；“都”读 dū"})

# —— 《摽有梅》：摽读 biào，坠落、落下；《采苹》“有齐季女”之齐读 zhāi，通“斋”，庄敬 ——
R("摽有梅", "biào yǒu méi", {0: "坠落、落下（读 biào，一说 biāo）"})
R("有齐季女", "yǒu zhāi jì nǚ", {1: "通“斋”，庄敬（读 zhāi）"})

# 按短语长度从长到短
RULES = sorted(P.items(), key=lambda kv: (-len(kv[0]), kv[0]))


def apply_rules(display):
    """返回 (readings, notes)：readings 与 display 等长（非汉字位为空串），notes 以 display 下标为键。"""
    n = len(display)
    out = pyfunc(display, style=Style.TONE, errors=lambda x: list(x))
    readings = [x[0] if x else "" for x in out]
    # 确保汉字位都有读音
    for i, ch in enumerate(display):
        if is_cjk(ch) and (not readings[i] or readings[i] == ch or not re.fullmatch(r"[a-zü\u00e0-\u01dc]+", readings[i])):
            readings[i] = ch
    notes = {}
    locked = [False] * n
    for phrase, (py, pnotes) in RULES:
        syls = py.split()
        cjk_rel = [j for j, c in enumerate(phrase) if is_cjk(c)]
        if len(cjk_rel) != len(syls):
            print("规则拼音数不符:", phrase, py, file=sys.stderr)
            continue
        start = 0
        while True:
            idx = display.find(phrase, start)
            if idx < 0:
                break
            positions = [idx + j for j in cjk_rel]
            if not any(locked[p] for p in positions):
                for k, p in enumerate(positions):
                    readings[p] = syls[k]
                    locked[p] = True
                for k, note in pnotes.items():
                    if k < len(positions):
                        notes[positions[k]] = note
            start = idx + 1
    # 单字默认读音（未锁定位置）
    for i, ch in enumerate(display):
        if not locked[i] and ch in CHAR_FIX and is_cjk(ch):
            readings[i] = CHAR_FIX[ch]
    # 单字提示
    for i, ch in enumerate(display):
        if ch in CHAR_NOTES and i not in notes and is_cjk(ch):
            notes[i] = CHAR_NOTES[ch]
    # 清理：非汉字位读空
    for i, ch in enumerate(display):
        if not is_cjk(ch):
            readings[i] = ""
    return readings, notes


def main():
    texts = load_texts()
    out_texts = {}
    alts = {}
    missing = []
    allchars = set()
    for t in texts:
        display = display_text(t)
        readings, notes = apply_rules(display)
        for i, ch in enumerate(display):
            if is_cjk(ch):
                allchars.add(ch)
                if not re.fullmatch(r"[a-zü\u00e0-\u01dc]+", readings[i] or ""):
                    missing.append((t["title"], i, ch, readings[i]))
        toks = []
        tok_notes = {}
        t_idx = 0
        for i, (ch, rd) in enumerate(zip(display, readings)):
            if ch == "\n":
                continue
            toks.append(rd)
            if i in notes:
                tok_notes[str(t_idx)] = notes[i]
            t_idx += 1
        # 校验：非换行字符数 == token 数
        assert len(toks) == len([c for c in display if c != "\n"]), t["title"]
        obj = {"py": " ".join(toks)}
        if tok_notes:
            obj["notes"] = {k: tok_notes[k] for k in sorted(tok_notes, key=int)}
        out_texts[t["title"]] = obj
    # 多音字备选读音
    for ch in sorted(allchars):
        reads = pyfunc(ch, style=Style.TONE, heteronym=True, errors=lambda x: list(x))
        rs = list(dict.fromkeys(reads[0] if reads else []))
        if len(rs) > 1:
            alts[ch] = rs
    js = "/* 由 tools/build_pinyin.py 生成，请勿手改 */\n"
    js += "window.PINYIN_TEXTS = " + json.dumps(out_texts, ensure_ascii=False, separators=(",", ":")) + ";\n"
    js += "window.PINYIN_ALTS = " + json.dumps(alts, ensure_ascii=False, separators=(",", ":")) + ";\n"
    open(OUT_PATH, "w", encoding="utf-8").write(js)
    print("texts", len(out_texts), "alts", len(alts), "kb", len(js) // 1024)
    if missing:
        print("缺读音", len(missing))
        for m in missing[:20]:
            print("  ", m)


if __name__ == "__main__":
    main()
