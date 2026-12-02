-- Erste Welle Sziget 2027, angekündigt 10.11.2026 (Quelle: festivalinfo.nl/news/59634, geprüft 22.11.2026).
-- Neue Welle: eigener INSERT mit ids w2-…, created = Zeitpunkt der Ankündigung (ms) → erscheint in der App als „Neu".
-- Mehrfach ausführbar. Weitere Acts trägt die Gruppe in der App ein.
INSERT OR IGNORE INTO acts (id, name, created_by, updated, created) VALUES
  ('w1-fontaines-dc',      'Fontaines D.C.',               'welle1', 1762732800000, 1762732800000),
  ('w1-katseye',           'Katseye',                      'welle1', 1762732800000, 1762732800000),
  ('w1-lola-young',        'Lola Young',                   'welle1', 1762732800000, 1762732800000),
  ('w1-bicep',             'Bicep',                        'welle1', 1762732800000, 1762732800000),
  ('w1-chris-stussy',      'Chris Stussy',                 'welle1', 1762732800000, 1762732800000),
  ('w1-gogol-bordello',    'Gogol Bordello',               'welle1', 1762732800000, 1762732800000),
  ('w1-idles',             'IDLES',                        'welle1', 1762732800000, 1762732800000),
  ('w1-kelis',             'Kelis',                        'welle1', 1762732800000, 1762732800000),
  ('w1-nothing-but-thieves','Nothing But Thieves',         'welle1', 1762732800000, 1762732800000),
  ('w1-royel-otis',        'Royel Otis',                   'welle1', 1762732800000, 1762732800000),
  ('w1-sofi-tukker',       'Sofi Tukker',                  'welle1', 1762732800000, 1762732800000),
  ('w1-tove-lo',           'Tove Lo',                      'welle1', 1762732800000, 1762732800000),
  ('w1-brina-knauss',      'Brina Knauss',                 'welle1', 1762732800000, 1762732800000),
  ('w1-cruz-beckham',      'Cruz Beckham & The Breakers',  'welle1', 1762732800000, 1762732800000),
  ('w1-florence-road',     'Florence Road',                'welle1', 1762732800000, 1762732800000),
  ('w1-genesis-owusu',     'Genesis Owusu',                'welle1', 1762732800000, 1762732800000),
  ('w1-kevin-de-vries',    'Kevin de Vries',               'welle1', 1762732800000, 1762732800000),
  ('w1-quest',             'Quest',                        'welle1', 1762732800000, 1762732800000),
  ('w1-rikas',             'Rikas',                        'welle1', 1762732800000, 1762732800000),
  ('w1-villanelle',        'Villanelle',                   'welle1', 1762732800000, 1762732800000);
