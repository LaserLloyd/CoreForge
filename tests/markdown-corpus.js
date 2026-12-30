/* The nasty texts for the parts thinking and markdown: how models, people and strangers really write. tests/parts-markdown.js puts every
   one through every mode, whole and cut into random pieces. Add a text here when one breaks an app; names must be unique.
   All of it is invented. */
window.markdownCorpus = (function () {
  'use strict';
  const T = '```', many = (s, n) => s.repeat(n);

  /* What the splitter must make of a text: [kind, text] in order. `open` cases are half a reply. */
  const T_ = (s) => ['thinking', s], A = (s) => ['text', s], U = (s, name) => ['tool', s, name];
  const reasoning = [
    ['no marks', 'Hello **there**', [A('Hello **there**')]],
    ['think', '<think>\nLet me see.\n</think>\n\nFour.', [T_('Let me see.'), A('Four.')]],
    ['any case, other name at the end', '<THINKING>a</Thought>b', [T_('a'), A('b')]],
    ['attributes and blanks', '< think time="3" >a</ think >b', [T_('a'), A('b')]],
    ['a maker\'s own prefix', '<seed:think>a</seed:think>b', [T_('a'), A('b')]],
    ['no beginning', 'I should add.\n</think>\n\nFour.', [T_('I should add.'), A('Four.')]],
    ['no beginning, no line of its own', 'I should add.</think>Four.', [T_('I should add.'), A('Four.')]],
    ['nested', '<think>a<think>b</think>c</think>d', [T_('ab\n\nc'), A('d')]],
    ['begun twice, ended once', '<think><think>a</think>answer', [T_('a'), A('answer')]],
    ['twice in one reply', '<think>a</think>one<think>b</think>two', [T_('a'), A('one'), T_('b'), A('two')]],
    ['an end too many', '<think>a</think>answer</think>', [T_('a'), A('answer')]],
    ['only an end', 'answer</think>', [A('answer')]],
    ['never ended', '<think>I wonder\nabout it', [T_('I wonder\nabout it')]],
    ['never ended, but with an answer', '<think>I wonder\n\n**Final Answer:** 42', [T_('I wonder'), A('42')]],
    ['nothing in it', '<think>\n\n</think>\n\nHi', [A('Hi')]],
    ['nothing after it', '<think>all of it</think>', [T_('all of it')]],
    ['channels', '<|channel|>analysis<|message|>Wants 4.<|end|><|start|>assistant<|channel|>final<|message|>Four.<|return|>', [T_('Wants 4.'), A('Four.')]],
    ['channels without message marks', '<|channel|>analysis Let me think <|channel|>final Four', [T_('Let me think'), A('Four')]],
    ['channels with a tool', '<|channel|>analysis<|message|>need web<|end|><|start|>assistant<|channel|>commentary to=functions.search <|constrain|>json<|message|>{"q":1}<|call|><|start|>assistant<|channel|>final<|message|>Done<|return|>', [T_('need web'), U('{"q":1}', 'search'), A('Done')]],
    ['channels, the first mark eaten', 'Wants four.<|end|><|start|>assistant<|channel|>final<|message|>Four.', [T_('Wants four.'), A('Four.')]],
    ['channels, a word before the work', '<|channel|>commentary<|message|>Let me check.<|end|><|start|>assistant<|channel|>final<|message|>Fine.', [A('Let me check.'), A('Fine.')]],
    ['channels, marks gone, names left', 'analysisThe user wants x.assistantfinalHello', [T_('The user wants x.'), A('Hello')]],
    ['a word that begins like that', 'analysisThe end', [A('analysisThe end')]],
    ['brackets', '[THINK]a[/THINK]b', [T_('a'), A('b')]],
    ['triangles', '◁think▷a◁/think▷b', [T_('a'), A('b')]],
    ['thought and solution', '<|begin_of_thought|>a<|end_of_thought|>\n<|begin_of_solution|>b<|end_of_solution|>', [T_('a'), A('b')]],
    ['start and end in capitals', '<|START_THINKING|>a<|END_THINKING|><|START_RESPONSE|>b<|END_RESPONSE|>', [T_('a'), A('b')]],
    ['one-sided marks', '<|channel>thought\nhm\n<channel|>Hi', [T_('hm'), A('Hi')]],
    ['a plan', '<plan>a</plan>b', [T_('a'), A('b')]],
    ['start and end in the name', '<|think_start|>a<|think_end|>b', [T_('a'), A('b')]],
    ['a channel with another name', '<|channel|>reflection<|message|>a<|end|><|start|>assistant<|channel|>final<|message|>b', [T_('a'), A('b')]],
    ['one-sided marks, another name', '<|channel>reasoning\na<channel|>b', [T_('a'), A('b')]],
    ['headings', 'Thinking: is it 4?\nyes\n\nAnswer: 4', [T_('is it 4?\nyes'), A('4')]],
    ['bold headings', '**Reasoning:**\nfoo\n\n**Final answer:** 4', [T_('foo'), A('4')]],
    ['real headings', '## Thinking\nfoo\n\n## Answer\nbar', [T_('foo'), A('bar')]],
    ['headings in Chinese', '思考过程：想一想\n\n最终答案：四', [T_('想一想'), A('四')]],
    ['a heading without an answer', 'Reasoning: the hard part is patience.', [A('Reasoning: the hard part is patience.')]],
    ['stray tokens', '<|im_start|>assistant\nHello<|im_end|></s>', [A('Hello')]],
    ['more stray tokens', 'Hi<|eot_id|><｜end▁of▁sentence｜><end_of_turn>', [A('Hi')]],
    ['struck out is no token', '<s>old</s> new', [A('<s>old</s> new')]],
    ['about the marks', 'Use the <think> tag to reason, then </think> to stop.', [A('Use the <think> tag to reason, then </think> to stop.')]],
    ['about a token', 'The token <|im_end|> ends a turn.', [A('The token <|im_end|> ends a turn.')]],
    ['in quotes', 'Write "<think>" first.', [A('Write "<think>" first.')]],
    ['in code', 'Write `<think>` first', [A('Write `<think>` first')]],
    ['in a code block', T + 'xml\n<think>\nfoo\n</think>\n' + T + '\nDone', [A(T + 'xml\n<think>\nfoo\n</think>\n' + T + '\nDone')]],
    ['a code block that never ends inside', '<think>\n' + T + 'py\nfoo\n</think>\nAnswer', [T_(T + 'py\nfoo'), A('Answer')]],
    ['an end shown as an example', '<think>\nsample:\n' + T + '\n</think>\n' + T + '\nmore\n</think>\nAnswer', [T_('sample:\n' + T + '\n</think>\n' + T + '\nmore'), A('Answer')]],
    ['begun in a sentence, never ended', 'It goes like this: <think> and so on', [A('It goes like this: <think> and so on')]],
    ['a tool while it thinks', '<think>a<tool_call>{"name":"web"}</tool_call>b</think>Done', [T_('a'), U('{"name":"web"}', 'web'), T_('b'), A('Done')]],
    ['a tool and its result', '<tool_call>{"name":"a1"}</tool_call><tool_response>42</tool_response>ok', [U('{"name":"a1"}', 'a1'), U('42', ''), A('ok')]],
    ['a tool cut off', 'x\n<tool_call>{"name":"web"', [A('x\n'), U('{"name":"web"', 'web')]],
    ['function tag', '<function=get_time>\n{}\n</function>ok', [U('{}', 'get_time'), A('ok')]],
    ['a tool while it thinks, and no more', '<think>Need web. <tool_call>{"name":"web"}</tool_call>', [T_('Need web.'), U('{"name":"web"}', 'web')]],
    ['a tool never ended while it thinks', '<think>I call <tool_call>{"name":"web"}\nand so on </think>\n\nThe answer.', [T_('I call'), U('{"name":"web"}\nand so on', 'web'), A('The answer.')]],
    ['a loose tick before the end', '<think>\nthe ` tick </think>Answer with ` tick', [T_('the ` tick'), A('Answer with ` tick')]],
    ['the answer tag while it thinks', '<think>I should write <answer>42</answer> now.</think>It is 42.', [T_('I should write <answer>42</answer> now.'), A('It is 42.')]],
    ['words that only look like a tag', '<thoughts of home>\nShe walks on.', [A('<thoughts of home>\nShe walks on.')]],
    ['wrapped answer', '<think>a</think><answer>b</answer>', [T_('a'), A('b')]],
    ['the word answer as a tag', 'the <answer> tag', [A('the <answer> tag')]],
    ['no marks at all: less and more', 'a < b, c > d, Vec<T>', [A('a < b, c > d, Vec<T>')]]
  ];
  const half = [
    ['<thi', []], ['Hi <', [A('Hi ')]], ['<think>', [T_('')]], ['<think>a</thi', [T_('a')]], ['<|channel|>analysis<|mess', []], ['Thinking: so', [T_('so')]],
    ['Well</think>', [T_('Well')]], ['x <|im_e', [A('x ')]], ['[THIN', []], ['a [li', [A('a [li')]], ['ok ◁thi', [A('ok ')]]
  ];

  const texts = {
    'empty': '', 'only blanks': ' \n\t\n ',
    'everything': '# Title\n\nSome **bold**, *thin*, ***both***, ~~gone~~, `code`, ==marked==, H~2~O and x^2^.\n\n> A quote\n> goes on\n\n- one\n- two\n  - deeper\n\n1. first\n2. second\n\n- [x] done\n- [ ] not done\n\n| Name | Size |\n|:--|--:|\n| b | 20 MB |\n| a | 3 MB |\n\n' + T + 'js\nconst a = 1;\n' + T + '\n\n---\n\nA note[^1].\n\n[^1]: The note.\n',
    'notes': '> [!NOTE]\n> First.\n\n> [!WARNING] With a title\n> - a list\n> - in it\n\n> [!NOPE]\n> A quote.',
    'fence never closed': 'Look:\n\n' + T + 'python\nprint("hi")\n\nfor x in y:\n    pass', 'tilde fence': '~~~sh\nls\n~~~\nafter',
    'fence in a list': '1. do\n   ' + T + '\n   code\n   ' + T + '\n2. more', 'markdown inside markdown': T + 'markdown\n# Title\n\n' + T + 'js\nlet a;\n' + T + '\nend\n' + T + '\nAfter it',
    'table cut in the middle': '| a | b |\n|---|---|\n| 1 | 2 |\n| 3', 'table without lines': 'a | b\n--|--\n1 | 2', 'table row too long': '| a |\n|---|\n| 1 | 2 | 3 |', 'table with breaks': '| a | b |\n|---|---|\n| x<br>y | **z** |',
    'marks never closed': '**bold and *thin and `code and ~~gone and [link](http://x.y and ==mark', 'marks alone': '** * _ ` ~~ == [ ]( ![ ', 'stars everywhere': '*a**b***c****d*****e', 'stars as signs': '2 * 3 * 4 = 24 and *.js, *.ts',
    'words_with_underscores': 'snake_case_name and __init__ and _this_', 'headings without blanks': '##Heading\n###Third\n#tag stays', 'underlined heading': 'Title\n===\n\nSecond\n---\ntext',
    'bold without blanks': '**重要：**内容。这是**“引用”**吗', 'wide marks': '「こんにちは」と言った。＊手を振る＊',
    'script': '<script>alert(1)</script>after', 'script in pieces': '<scr<script>ipt>alert(1)</scr</script>ipt>', 'events': '<img src=x onerror="alert(1)"><b onclick=alert(1)>b</b><details ontoggle=alert(1) open><summary>s</summary>d</details>',
    'bad links': '[a](javascript:alert(1)) [b](JaVaScRiPt:alert(1)) [c](java\nscript:alert(1)) [d](data:text/html,<script>alert(1)</script>) [e](vbscript:x) [f](&#106;avascript:alert(1)) <javascript:alert(1)> [g](\u0001javascript:alert(1))',
    'bad pictures': '![a](javascript:alert(1)) ![b](data:text/html;base64,PHNjcmlwdD4=) ![c](data:image/svg+xml,<svg onload=alert(1)>) ![d](x" onerror="alert(1))',
    'svg': '<svg><script>alert(1)</script></svg><svg onload=alert(1)><a xlink:href="javascript:alert(1)"><text>t</text></a></svg><math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=1 onerror=alert(1)&gt;">',
    'frames and forms': '<iframe src="javascript:alert(1)"></iframe><form action="//x.y"><input name=a><button formaction=javascript:alert(1)>go</button></form><base href="//x.y"><meta http-equiv=refresh content=0><link rel=stylesheet href=//x.y><style>*{display:none}</style><object data=x></object>',
    'our own marks forged': '<span data-md-img="javascript:alert(1)" data-md-href="javascript:alert(1)" data-md-embed="0" data-md-do="wrap" data-md-math="x">forged</span> <a data-md-href="javascript:alert(1)" href="javascript:alert(1)">a</a>',
    'attributes in links': '[x](http://a.b "ti\\"tle\\" onmouseover=alert(1)") [y](<http://a.b/ c>) [z](http://a.b/"onclick="alert(1))', 'comment': 'a <!-- hidden --> b <!-- never ended', 'cdata': '<![CDATA[x]]> <?php echo 1 ?> <!DOCTYPE html>',
    'generics': 'Use Map<String, List<Item>> and <Component prop={x}> or std::vector<int>.', 'html for form': '<center>**mid**</center>\n\n<table><tr><td>a</td></tr></table>\n\npress <kbd>Ctrl</kbd>, x<sup>2</sup>', 'details over blocks': '<details>\n<summary>More</summary>\n\n- a\n- b\n\n</details>\n\nafter', 'details never ended': '<details>\n<summary>More</summary>\n\n**in** it\n\nand on',
    'named wrong': '[paypal.example](https://evil.example/login) https://fine.example/a_(b)_c?d=1&e=2.', 'links by name': 'See [one][1] and [two].\n\n[1]: https://a.example "One"\n[two]: https://b.example',
    'entities': '&lt;b&gt; &amp; &copy; &#x41; &notathing; a & b', 'maths': 'It costs $5 and $10. $a^2 + b^2 = c^2$, \\(\\alpha \\le \\beta\\).\n\n$$\\frac{a+1}{b}$$\n\n\\[ \\sum_{i=1}^{n} i \\]\n\nand $$ never ended', 'footnotes in disorder': 'A[^b] B[^a] C[^none]\n\n[^a]: one\n[^b]: two\n    more of two\n[^c]: never named',
    'right to left': 'שלום **עולם** hello\n\nمرحبا `code` بالعالم\n\n- פריט\n- item\n\n| עברית | English |\n|--|--|\n| א | a |', 'both directions in a line': 'The word \u202eevil\u202c and שלום (hello) 123.',
    'emoji and marks': '👩‍👩‍👧‍👦 **👍🏽** *é́́* ก็็็ Z̴̡͝a̷͜l̶͝g̷o 🇯🇵', 'zero width': '\u200b**bold**\u200b and \ufeff# no\u200cbreak', 'control signs': 'a\u0000b\u0007c\r\nd\re', 'lone surrogate': 'a\ud83d b',
    'whole role play': '*Mira leans on the rail.* "Did you hear that?" she says, *really* quiet. ~don\'t move~\n\nBo: "GET DOWN, NOW!" *drops the lamp*\nMira: (whispering) "I told you."\n\n((back in five minutes))\n\n* * *\n\n_I should have stayed home._ `What was that noise` [Scene: the pier, dawn]',
    'role play, badly closed': '*She smiles. "Hello" *waves\n\nsmiles.* "Hi" *He nods*\n\n**looks up* "Who?" * steps back *\n\n"Never closed, he said', 'quotes of all kinds': '"a b" “c d” „e f“ «g h» »i j« 「k」 『l』 “m n" "o p” it\'s 5\'10" tall', 'aside over paragraphs': '((one\n\ntwo\n\nthree)) four\n\n((never ended', 'line of tildes': 'one\n~~~\ntwo\n---\nthree\n===\nfour', 'indented telling': '    The rain fell.\n\n\u3000\u3000雨が降る。\n\n\tShe waited.',
    'signs that end a tag': 'The rule $A --> B = C$ holds, \\(x[i]>0\\).\n\n![Flow: Alpha --> Beta](https://a.example/c.png) [docs](https://a.example/a-->b "to </title> there")\n\n> [!NOTE] Client --> Server\n> text',
    'more cells than columns': '| Op | Name |\n|---|---|\n| `x | y` | bitwise |\n| one | two | three |', 'words on the line of the fence': T + 'python print("one")\nprint("two")\n' + T + '\n\n' + T + 'Here is the answer:\nfoo\n' + T,
    'addresses nobody uses': '[Answer]: 42\n\nsee [x][1]\n\n[1]: https://a.example\n[2]: https://b.example "Bee"', 'notes in quotes, and twice': '> [^1]: inside\n\nA[^1]\n\n[^1]: second\n\n- [^2]: listed',
    'little faces and powers': 'x^2+y^2=z^2, 2^10^3, Hi ^_^ and (~_~)', 'hidden words': 'She was f***ing angry. "F*** you!" ***both***', 'tildes in code': T + '\na\n~~~\nb\n' + T + '\n\n~~~js\nlet a;\n~~~\nShe smiles.',
    'stars for the hotel': 'Rated 5* by the guests, the inn was full.', 'spaces': 'a' + many(' ', 60000) + 'b\n\n* ' + many(' ', 60000) + 'x', 'marks to hide': many('~a~ ==b== ', 1500),
    'whole paragraphs': '*Rain falls.\nIt does not stop.*\n\n"STOP"\n\n"GET OUT NOW!"\n\n(I should not be here.)\n\nHe left (which was odd) at dawn. (v2) (42)\n\n((brb *now* all right))',
    'shouting': '"NO WAY!" FBI and CIA. "Is NASA real?" "STOP!"', 'names': 'Anna Maria: hi\n**Bo:** "yes"\nNote: text\nhttp://x.y: no\n老王：“你好”', 'speech with things in it': '"see **this** and `that` and [link](https://a.example)," he said.',
    'lists after text': 'Buy:\n- a\n- b\n1984. It was\n* c', 'loose list': '- a\n\n  more\n\n- b\n\n\n- c', 'numbers go on': '3. three\n4. four\n\ntext\n\n5. five',
    'citations and boxes': '【4†source】 [[view:x]] {{user}} <|unknown|> \\boxed{42}', 'escaped': '\\*not\\* \\# \\[x\\] \\`y\\` \\\\', 'backslash at the end': 'end\\',
    'deep list': Array.from({ length: 60 }, (_, i) => many('  ', i) + '- level' + i).join('\n'), 'deep quote': many('> ', 300) + 'deep', 'deep brackets': many('[', 400) + 'x' + many(']', 400), 'deep marks': many('**a *b ', 200), 'deep html': many('<b><i>', 300) + 'deep',
    'long word': many('a', 30000), 'long line': many('word **bold** `code` ', 2000), 'wall of stars': many('*', 5000) + 'x', 'wall of ticks': many('`', 5000) + 'x', 'wall of tags': many('<', 5000) + many('<a ', 3000), 'wall of links': many('[a](', 3000), 'wall of pictures': many('![', 3000), 'wall of formulas': many('\\(', 3000) + many('$a', 3000), 'wall of quotes': many('" ', 3000) + many('((', 3000), 'wall of tildes': many('~a ', 3000) + many('^b', 3000), 'wall of footnotes': many('[^a]', 2000), 'wall of pipes': many('|', 5000), 'wall of underscores': many('_a', 5000), 'wall of brackets': many('- [ ', 2000), 'blank lines': many('\n', 20000) + 'x'
  };
  /* 200 KB, as after a long evening. */
  texts['200 KB'] = many(texts.everything.replace(/\[\^1\](?::[^\n]*)?/g, '') + '\n' + texts['whole role play'] + '\n\n', 230).slice(0, 200000);
  return { reasoning, half, texts };
})();
