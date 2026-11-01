import ts from 'typescript';

export function addCodeSpacing(text, fileName = 'source.ts') {
  const source = ts.createSourceFile(
    fileName,
    text,
    ts.ScriptTarget.Latest,
    true,
  );
  const edits = new Map();
  const isImport = (node) =>
    ts.isImportDeclaration(node) || ts.isImportEqualsDeclaration(node);
  const isMethod = (node) =>
    ts.isMethodDeclaration(node) ||
    ts.isConstructorDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node);

  function separate(nodes, shouldSeparate) {
    for (let index = 1; index < nodes.length; index++) {
      const previous = nodes[index - 1];
      const current = nodes[index];
      if (!shouldSeparate(previous, current)) continue;
      const between = text.slice(previous.end, current.getStart(source));
      const newline = between.indexOf('\n');
      if (newline < 0 || /\n[ \t]*\r?\n/.test(between)) continue;
      edits.set(previous.end + newline + 1, {
        end: previous.end + newline + 1,
        text: '\n',
      });
    }
  }

  separate(
    source.statements,
    (previous, current) => !(isImport(previous) && isImport(current)),
  );
  function visit(node) {
    if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
      separate(
        node.members,
        (previous, current) =>
          isMethod(previous) ||
          isMethod(current) ||
          ts.isPropertyDeclaration(previous) ||
          ts.isPropertyDeclaration(current),
      );
      for (const member of node.members) {
        if (!ts.isPropertyDeclaration(member)) continue;
        const decorators = ts.getDecorators(member) ?? [];
        const start = member.getStart(source);
        const lineStart = text.lastIndexOf('\n', start - 1) + 1;
        const indent = text.slice(lineStart, start).match(/^[ \t]*/)[0];
        for (const decorator of decorators) {
          const gap = text.slice(decorator.end).match(/^[ \t]+/);
          if (!gap || /[\r\n]/.test(text[decorator.end + gap[0].length] ?? ''))
            continue;
          edits.set(decorator.end, {
            end: decorator.end + gap[0].length,
            text: '\n' + indent,
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  for (const [position, edit] of [...edits].sort(
    ([left], [right]) => right - left,
  )) {
    text = text.slice(0, position) + edit.text + text.slice(edit.end);
  }
  return text;
}
