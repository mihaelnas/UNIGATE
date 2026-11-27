BEGIN;

-- Catégories de véhicules
INSERT INTO vehicle_categories (name, description)
VALUES
    ('Voiture', 'Véhicule léger particulier'),
    ('Moto', 'Motocyclette et scooter'),
    ('Taxi', 'Véhicule de transport de personnes'),
    ('Bus', 'Véhicule de transport collectif'),
    ('Camion', 'Véhicule de transport de marchandises'),
    ('Véhicule d''urgence', 'Ambulance, police, pompiers et autres services d''urgence'),
    ('Autre', 'Autre type de véhicule')
ON CONFLICT (name) DO NOTHING;

-- Barrières virtuelles
INSERT INTO barriers (name, direction, state, is_enabled)
VALUES
    ('Barrière d''entrée', 'entry', 'closed', TRUE),
    ('Barrière de sortie', 'exit', 'closed', TRUE)
ON CONFLICT (direction) DO NOTHING;

COMMIT;