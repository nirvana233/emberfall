#!/usr/bin/env bash
# Regenerate optional UI font subsets after editing the Chinese copy. Uses fonttools[woff].
set -eu
src="${1:?pass a directory with brush.ttf (Ma Shan Zheng) and russo.ttf (Russo One)}"
temp=$(mktemp)
trap 'unlink "$temp"' EXIT
find src -name '*.ts' -o -name '*.css' | sort | xargs cat > "$temp"
cat index.html >> "$temp"
echo '烬刃苍穹遗迹剑豪剑士落枫长桥低语之森暮钟城垣星月回廊白曜城烬王祭坛苍岚登场首领过关成功战斗胜利区域通关完美闪避挑战失败逃脱击败委托完成装备锻造商店技能加点操作说明系统设置继续游戏再战返回城镇再次挑战重燃剑心' >> "$temp"
noto="$src/NotoSansCJK-Bold.ttc"
if [ ! -f "$noto" ]; then noto=/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc; fi
pyftsubset "$src/brush.ttf" --unicodes="U+0020-007e" --text-file="$temp" --name-IDs="0,1,2,3,4,5,6,13,14" --flavor=woff2 --output-file=public/fonts/brush.woff2
pyftsubset "$src/russo.ttf" --unicodes="U+0020-007e,U+00d7" --name-IDs="0,1,2,3,4,5,6,13,14" --flavor=woff2 --output-file=public/fonts/display.woff2
pyftsubset "$noto" --font-number=2 --text-file="$temp" --unicodes="U+0020-007e" --name-IDs="0,1,2,3,4,5,6,13,14" --flavor=woff2 --output-file=public/fonts/combat.woff2
# Re-name our modified display font to respect the Reserved Font Name.
python3 - <<'PY'
from fontTools.ttLib import TTFont
name = 'public/fonts/display.woff2'
face = TTFont(name, recalcTimestamp=False)
for entry in face['name'].names:
    new = {
        1:'Ember Numerals', 3:'Ember Numerals Regular',
        4:'Ember Numerals Regular', 6:'EmberNumerals-Regular',
        16:'Ember Numerals', 18:'Ember Numerals Regular', 21:'Ember Numerals',
    }.get(entry.nameID)
    if new:
        entry.string = new.encode(entry.getEncoding())
face.save(name)
PY
