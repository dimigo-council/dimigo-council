import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/format.dart';
import '../../kit/kit.dart';
import '../activities/activity_widgets.dart';
import '../status.dart';
import 'inquiries_api.dart';
import 'inquiry_widgets.dart';

/// 질문과 건의 목록. 학생은 전체 공개 질의와 내 질의, 학생회는 모든 질의를 본다.
class InquiryListPage extends StatefulWidget {
  const InquiryListPage({
    super.key,
    required this.council,
    this.mineOnly = false,
  });

  final bool council;

  /// "내 질의만 보기"를 켜고 연다 (홈의 내 질의)
  final bool mineOnly;

  @override
  State<InquiryListPage> createState() => _InquiryListPageState();
}

class _InquiryListPageState extends State<InquiryListPage> {
  static const _all = '전체';
  String _filter = _all;
  late bool _mineOnly = widget.mineOnly;

  @override
  void didUpdateWidget(InquiryListPage old) {
    super.didUpdateWidget(old);
    if (widget.mineOnly && !old.mineOnly) _mineOnly = true;
  }

  @override
  Widget build(BuildContext context) => AsyncView(
    load: listInquiries,
    builder: (context, inquiries) {
      final visible = inquiries
          .where((item) => _filter == _all || item.status == _filter)
          .where((item) => !_mineOnly || item.mine)
          .toList();
      return PageBody(
        children: [
          PageHeading(
            '질문과 건의',
            actions: [
              if (!widget.council)
                KitButton(
                  '질의하기',
                  icon: KitIcons.add,
                  tone: ButtonTone.accent,
                  solid: true,
                  onTap: () => open(context, '/inquiries/new'),
                ),
            ],
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: Gap.s100,
            children: [
              FilterChips(
                items: {
                  _all: _all,
                  for (final status in inquiryStatuses) status: status,
                },
                value: _filter,
                onChanged: (value) => setState(() => _filter = value),
              ),
              if (!widget.council)
                CheckRow(
                  label: '내 질의만 보기',
                  checked: _mineOnly,
                  onChanged: (value) => setState(() => _mineOnly = value),
                ),
            ],
          ),
          if (visible.isEmpty)
            EmptyState(
              _mineOnly && inquiries.every((item) => !item.mine)
                  ? '아직 보낸 질의가 없어요. 학교생활에서 궁금하거나 바뀌었으면 하는 점을 알려주세요.'
                  : '이 상태의 질의가 없어요.',
            )
          else
            ListCard(
              rows: [
                for (final inquiry in visible)
                  _InquiryRow(inquiry, council: widget.council),
              ],
            ),
        ],
      );
    },
  );
}

class _InquiryRow extends StatelessWidget {
  const _InquiryRow(this.inquiry, {required this.council});

  final Inquiry inquiry;
  final bool council;

  @override
  Widget build(BuildContext context) => ListRow(
    title: inquiry.title,
    badges: [InquiryStatusBadge(inquiry), ScopeBadge(inquiry.scope)],
    meta: '${inquiry.meta} · ${shortDate(inquiry.submittedAt)}',
    aside: [InquiryLike(inquiry, council: council)],
    onTap: () => open(context, basePath(council, '/inquiries/${inquiry.id}')),
  );
}

/// 공감: 학생은 전체 공개 질의에서 켜고 끄고, 학생회는 수만 본다.
class InquiryLike extends StatefulWidget {
  const InquiryLike(this.inquiry, {super.key, required this.council});

  final Inquiry inquiry;
  final bool council;

  @override
  State<InquiryLike> createState() => _InquiryLikeState();
}

class _InquiryLikeState extends State<InquiryLike> {
  bool _busy = false;

  Future<void> _toggle() async {
    setState(() => _busy = true);
    try {
      await toggleLike(widget.inquiry.id);
    } on Exception catch (caught) {
      if (mounted) {
        showToast(context, errorMessage(caught, '공감하지 못했어요.'));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => LikeButton(
    count: widget.inquiry.likes,
    liked: widget.inquiry.liked,
    subject: widget.inquiry.title,
    onTap: widget.council || widget.inquiry.scope != '전체 공개'
        ? null
        : () {
            if (!_busy) unawaited(_toggle());
          },
  );
}
