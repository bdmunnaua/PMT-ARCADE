-- Call Bridge and Twenty-Nine now follow the Bangladeshi rules (docs/research/*.md): new
-- descriptions and module versions in the game registry.
UPDATE games SET description = 'Bangladeshi Call Bridge for 4 players: call 2–8 tricks, spades are trump, make your call or one more (a call of 8 scores 13). Highest score after 5 rounds wins.', game_version = '1.1.0' WHERE id = 'game-02';
UPDATE games SET description = 'The Bangladeshi team card game: bid 16–28, pick the trump colour (or the 7th card), double and redouble, marriage — partners win together.', game_version = '1.1.0' WHERE id = 'game-03';
