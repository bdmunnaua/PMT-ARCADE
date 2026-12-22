-- Hazari (হাজারী): the Bangladeshi 4-player card game (docs/research/hazari.md) takes free slot game-07.
-- Same stakes and table size as Call Bridge; bots may fill empty seats.
UPDATE games
SET slug = 'hazari',
    name = 'Hazari (হাজারী)',
    description = 'The Bangladeshi 1000-point card game for 4: arrange your 13 cards into 3+3+3+4, beat the table group by group and race to 1000.',
    thumbnail_url = '/games/hazari.svg',
    module_key = 'hazari',
    kind = 'ROOM',
    enabled = 1,
    maintenance_mode = 0,
    minimum_stake_units = 1000,
    maximum_stake_units = 1000000000,
    minimum_players = 4,
    maximum_players = 4,
    game_version = '1.0.0',
    updated_at = CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE id = 'game-07';
