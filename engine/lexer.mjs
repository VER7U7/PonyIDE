


export function getParsedText() {
    return [
        { type: 'tab', value: '\t' },
        { type: 'keyword', value: 'const' },
        { type: 'whitespace', value: ' ' },
        { type: 'string', value: 'a' },
        { type: 'whitespace', value: ' ' },
        { type: 'set', value: '=' },
        { type: 'whitespace', value: ' ' },
        { type: 'integer', value: '10' },
        { type: 'endliner', value: ';' },
        { type: 'comment', value: '//tipo text' },
    ];
}
