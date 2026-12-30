  /* ---- What a sentence calls for ----
     Data: a pattern and the reaction it brings; the first that fits counts. An app replaces the table (UIComponents.stage.senses) or gives a
     function of its own. It reads signs and a few plain words, nothing more: no model, nothing leaves the page. */
  const SENSES = [
    [/[\u{1F602}\u{1F923}\u{1F606}\u{1F604}\u{1F601}]|\b(?:ha(?:ha)+|he(?:he)+|lol|lmao|rofl)\b|\b(?:laughs?|giggles?|chuckles?)\b/iu, 'laugh'],
    [/[\u{1F389}\u{1F38A}\u{1F973}\u{1F3C6}\u{1F64C}]|\b(?:congrat\w*|hooray|hurray|woo ?hoo|well done|we did it|it worked|happy birthday)\b/iu, 'celebrate'],
    [/[\u{1F622}\u{1F62D}\u{1F61E}\u{1F614}\u{1F494}]|\b(?:sorry|unfortunately|sadly|i'?m afraid|my condolences|regret|that(?:'s| is| must be| sounds) (?:hard|tough|awful|terrible|sad|difficult)|sighs?)\b/iu, 'sympathy'],
    [/[\u{1F609}\u{1F61C}\u{1F92B}]|\b(?:just kidding|between (?:you and me|us)|winks?|our (?:little )?secret)\b/iu, 'wink'],
    [/[\u{1F62E}\u{1F632}\u{1F631}\u{1F92F}]|\b(?:wow|whoa|oh my|incredible|unbelievable|amazing|no way|gasps?|who knew)\b|\?!|!\?/iu, 'surprise'],
    [/^\W*(?:hi|hello|hey|welcome|good (?:morning|afternoon|evening)|greetings)\b|\u{1F44B}|\bwaves?\s*(?:$|[*)])/iu, 'greet'],
    [/^\W*(?:no\b(?! (?:problem|worries|doubt))|nope|not (?:quite|really|exactly)|i disagree|that(?:'s| is) (?:not (?:right|true|correct)|wrong|incorrect))|\u{1F44E}|\bshakes? (?:his|her|their|my) head\b/iu, 'disagree'],
    [/^\W*(?:yes|yeah|yep|sure|of course|absolutely|exactly|certainly|definitely|right|agreed|no problem|you(?:'re| are) right)\b|[\u{1F44D}\u{2705}]|\bnods?\b/iu, 'agree'],
    [/[\u{1F600}\u{1F603}\u{1F60A}\u{1F642}\u{1F970}\u{2764}]|\b(?:great|glad|good news|wonderful|lovely|excellent|perfect)\b/iu, 'agree']
  ];
  /* sense(text): the reaction, or '' for none. */
  const sense = (text) => { const hit = UI.stage.senses.find(([sign]) => sign.test(text)); return hit ? hit[1] : ''; };

  /* The marks of Markdown, links and code are not said aloud. */
  const sayable = (text) => text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/[*_`#>|~]+/g, '').replace(/\p{Extended_Pictographic}\uFE0F?/gu, '');
