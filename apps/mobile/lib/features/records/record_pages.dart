import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pdfrx/pdfrx.dart';
import 'package:share_plus/share_plus.dart';

import '../../core/format.dart';
import '../../kit/kit.dart';
import '../activities/activity_widgets.dart';
import '../status.dart';
import 'records_api.dart';

/// 활동 기록 목록: 사이트 관리자가 배포한 PDF
class RecordListPage extends StatefulWidget {
  const RecordListPage({super.key, required this.council});

  final bool council;

  @override
  State<RecordListPage> createState() => _RecordListPageState();
}

class _RecordListPageState extends State<RecordListPage> {
  String _query = '';

  @override
  Widget build(BuildContext context) => AsyncView(
    load: listRecords,
    builder: (context, records) {
      final keyword = _query.trim();
      final visible = records
          .where((record) => record.title.contains(keyword))
          .toList();
      return PageBody(
        children: [
          // 학생회 화면에서는 위 제목 줄이 이름을 보여준다.
          if (!widget.council) const PageHeading('활동 기록'),
          KitInput(
            semanticLabel: '활동 기록 찾기',
            placeholder: '기록 제목으로 검색',
            leadingIcon: KitIcons.search,
            textInputAction: TextInputAction.search,
            onChanged: (value) => setState(() => _query = value),
          ),
          if (visible.isEmpty)
            EmptyState(keyword.isEmpty ? '아직 게시된 활동 기록이 없어요.' : '찾는 기록이 없어요.')
          else
            ListCard(
              rows: [
                for (final record in visible)
                  ListRow(
                    title: record.title,
                    meta: '${shortDate(record.publishedAt)} 게시',
                    onTap: () => open(
                      context,
                      basePath(widget.council, '/records/${record.id}'),
                    ),
                  ),
              ],
            ),
        ],
      );
    },
  );
}

/// 활동 기록 PDF 보기
class RecordViewerPage extends StatelessWidget {
  const RecordViewerPage({super.key, required this.id});

  final String id;

  Future<void> _save(BuildContext context, ActivityRecord record) async {
    try {
      final data = await rootBundle.load(record.asset);
      await SharePlus.instance.share(
        ShareParams(
          files: [
            XFile.fromData(
              data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes),
              mimeType: 'application/pdf',
            ),
          ],
          fileNameOverrides: ['${record.title}.pdf'],
        ),
      );
    } on Object {
      if (context.mounted) showToast(context, 'PDF를 내보내지 못했어요.');
    }
  }

  @override
  Widget build(BuildContext context) => SubPage(
    title: '활동 기록',
    body: AsyncView(
      load: () => getRecord(id),
      builder: (context, record) {
        final c = context.colors;
        return Column(
          children: [
            Container(
              color: c.background,
              padding: const EdgeInsets.fromLTRB(20, 16, 8, 16),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: Gap.s50,
                      children: [
                        KText(
                          record.title,
                          header: true,
                          style: KitText.headline.strong.on(c.glyph),
                        ),
                        AsideText('${fullDate(record.publishedAt)} 게시'),
                      ],
                    ),
                  ),
                  KitIconButton(
                    KitIcons.download,
                    label: 'PDF 저장·공유',
                    onTap: () => unawaited(_save(context, record)),
                  ),
                ],
              ),
            ),
            const KitDivider(),
            Expanded(
              child: PdfViewer.asset(
                record.asset,
                params: PdfViewerParams(backgroundColor: c.backgroundSecondary),
              ),
            ),
          ],
        );
      },
    ),
  );
}
