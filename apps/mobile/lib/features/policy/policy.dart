/// 이용약관·개인정보처리방침 문서. 본문은 웹(policyContent.ts)에서 옮긴다.
class PolicyDocument {
  const PolicyDocument(this.title, this.articles);

  final String title;
  final List<PolicyArticle> articles;
}

class PolicyArticle {
  const PolicyArticle(this.title, this.items, {this.numbered = const {}});

  final String title;

  /// 문단들. [numbered]에 든 순서의 항목은 번호 목록이다.
  final List<List<String>> items;
  final Set<int> numbered;
}
