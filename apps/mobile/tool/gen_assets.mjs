// 웹의 DIMI UI KIT 아이콘과 약관 본문을 Dart로 옮긴다.
// 실행: node apps/mobile/tool/gen_assets.mjs (Node 24 이상, 저장소 루트에서)
import { writeFileSync } from 'node:fs';
import * as icons from '../../frontend/src/dimi-ui-kit/icons.generated.ts';
import { privacy, terms } from '../../frontend/src/pages/policyContent.ts';

/** 앱에서 쓰는 아이콘만 옮긴다. 새 아이콘이 필요하면 여기에 이름을 더하고 다시 실행한다. */
const used = [
  'add', 'arrowBackIos', 'arrowForwardIos', 'article', 'articleFill', 'assignment',
  'assignmentFill', 'calendarToday', 'check', 'checkCircle', 'close', 'delete',
  'download', 'folder', 'forum', 'forumFill', 'globe', 'groups', 'groupsFill',
  'heart', 'heartFill', 'home', 'homeFill', 'info', 'keyboardArrowDown', 'link',
  'lock', 'logout', 'more', 'person', 'personAdd', 'personFill', 'report', 'school',
  'search', 'settings', 'share', 'shield', 'campaign', 'campaignFill', 'warning',
  'folderFill',
];

const header =
  '// tool/gen_assets.mjs가 만든 파일이다. 직접 고치지 않는다.\n\n';
const upper = (name) => name[0].toUpperCase() + name.slice(1);
const str = (value) =>
  `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('$', '\\$').replaceAll('\n', '\\n')}'`;

let out = `${header}/// DIMI UI KIT 아이콘의 24×24 path.\nabstract final class KitIcons {\n`;
for (const name of used) {
  const icon = icons[`icon${upper(name)}`];
  if (!icon) throw new Error(`없는 아이콘: ${name}`);
  out += `  static const ${name} =\n      ${str(icon.d)};\n`;
}
out += '}\n';
writeFileSync(new URL('../lib/kit/icons.g.dart', import.meta.url), out);

const policy = (name, doc) =>
  `const ${name} = PolicyDocument(${str(doc.title)}, [\n${doc.articles
    .map(
      (article) =>
        `  PolicyArticle(${str(article.title)}, [\n${article.items
          .map((item) =>
            Array.isArray(item)
              ? `    [\n${item.map((line) => `      ${str(line)},\n`).join('')}    ],\n`
              : `    [${str(item)}],\n`,
          )
          .join('')}  ], numbered: {${article.items
          .flatMap((item, i) => (Array.isArray(item) ? [i] : []))
          .join(', ')}}),\n`,
    )
    .join('')}]);\n`;
writeFileSync(
  new URL('../lib/features/policy/policy_content.g.dart', import.meta.url),
  `${header}import 'policy.dart';\n\n${policy('termsDocument', terms)}\n${policy('privacyDocument', privacy)}`,
);
