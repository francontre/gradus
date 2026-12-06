// Guarda de accesibilidad: analiza el código de pantallas y componentes y falla si
// alguien añade un botón o un campo de texto que un lector de pantalla no sabría leer.
//
//  - Todo TouchableOpacity debe tener accessibilityRole.
//  - Si no tiene texto legible (solo icono o un símbolo como ✕ ‹ ⋮), debe tener accessibilityLabel.
//  - Todo TextInput debe tener accessibilityLabel.

const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const SRC = path.join(__dirname, '..', 'src');

const files = () =>
  ['screens', 'components'].flatMap((dir) =>
    fs
      .readdirSync(path.join(SRC, dir))
      .filter((f) => f.endsWith('.js'))
      .map((f) => path.join(dir, f)),
  );

const nameOf = (el) => el.openingElement.name.name || '';
const attr = (el, name) => el.openingElement.attributes.find((a) => a.name && a.name.name === name);

function inspectChildren(node) {
  let literal = '';
  let dynamic = false;
  let hasText = false;
  (function walk(n) {
    if (!n) return;
    if (n.type === 'JSXElement') {
      if (nameOf(n) === 'Text') hasText = true;
      n.children.forEach(walk);
    } else if (n.type === 'JSXFragment') {
      n.children.forEach(walk);
    } else if (n.type === 'JSXText') {
      literal += n.value.trim();
    } else if (n.type === 'JSXExpressionContainer') {
      if (n.expression.type === 'StringLiteral') literal += n.expression.value;
      else if (n.expression.type !== 'JSXEmptyExpression') dynamic = true;
    }
  })(node);
  return { literal: literal.replace(/\s/g, ''), dynamic, hasText };
}

function findProblems(file) {
  const code = fs.readFileSync(path.join(SRC, file), 'utf8');
  const ast = parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
  const problems = [];
  traverse(ast, {
    JSXElement(p) {
      const el = p.node;
      const name = nameOf(el);
      const where = `${file}:${el.loc.start.line}`;
      if (name === 'TouchableOpacity') {
        if (!attr(el, 'accessibilityRole')) problems.push(`${where} botón sin accessibilityRole`);
        if (!attr(el, 'accessibilityLabel')) {
          const t = inspectChildren(el);
          const noText = !t.hasText && !t.dynamic;
          const onlySymbol = t.literal.length > 0 && t.literal.length <= 2 && !t.dynamic;
          if (noText || onlySymbol)
            problems.push(`${where} botón sin texto legible ni accessibilityLabel`);
        }
      }
      if (name === 'TextInput' && !attr(el, 'accessibilityLabel')) {
        problems.push(`${where} campo de texto sin accessibilityLabel`);
      }
    },
  });
  return problems;
}

describe('accesibilidad de botones y campos', () => {
  it.each(files())('%s', (file) => {
    expect(findProblems(file)).toEqual([]);
  });
});
