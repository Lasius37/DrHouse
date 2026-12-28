import re
import argparse
import json
from pathlib import Path
from math import isfinite

import hashlib
import openpyxl


SCHEMA_VERSION = "1.0"
SOURCE_FILES = (
    "Dr_Maison_Encyclopedie.xlsx",
    "Dr_Maison_Referentiels_medicaux.xlsx",
    "Dr_Maison_Patient_001.xlsx",
)
COMMON_NAME_OVERRIDES = {
    (
        "Synonyme taxonomique : Mycoplasmoides pneumoniae ; "
        "nom médical conservé."
    ): ["Mycoplasmoides pneumoniae"],

    "Chlamydophila pneumoniae (ancien nom)": [
        "Chlamydophila pneumoniae"
    ],

    "C. difficile (anciennement Clostridium difficile)": [
        "C. difficile",
        "Clostridium difficile",
    ],

    "Nom clinique conservé ; proche d’Escherichia coli.": [],

    (
        "Désignation clinique documentée ; "
        "nom non validement publié selon LPSN."
    ): [],

    (
        "Désignation clinique conservée ; "
        "statut taxonomique discuté (voir R12)."
    ): [],
}
MANIFESTATION_CATEGORIES = {
    "Signe observable": "observableSign",
    "Symptôme ressenti": "reportedSymptom",
    "Constante mesurable": "measurement",
}
VALUE_TYPES = {
    "Booléen": "boolean",
    "Quantitatif": "number",
    "Textuel": "text",
}
EXAM_CATEGORIES = {
    "Imagerie": "imaging",
    "Microbiologie": "microbiology",
    "Clinique": "clinical",
    "Biochimie": "biochemistry",
    "Immunologie": "immunology",
    "Biologie": "biology",
    "Endoscopie": "endoscopy",
}
MANIFESTATION_FREQUENCIES = {
    "Possible — fréquence non précisée": "unspecified",
    "Fréquent": "frequent",
    "Peu fréquent": "infrequent",
    "Rare": "rare",
}
SAMPLE_CATEGORIES = {
    "Sanguin": "blood",
    "Respiratoire": "respiratory",
    "Urinaire": "urinary",
    "Digestif": "digestive",
    "Génital": "genital",
    "Cutané": "cutaneous",
    "Sensoriel": "sensory",
    "Profond": "deep",
}
ANALYSIS_RESULT_KINDS = {
    "Nombre": "number",
    "Texte / observation": "observation",
    "Qualitatif": "qualitative",
    "6 valeurs binaires": "binaryProfile",
    "1 à 4 niveaux 0–3": "treatmentLevels",
}
ANALYSIS_RESULT_SOURCES = {
    "Patient": "patient",
    "Patient + espèce réelle": "patientAndActualSpecies",
    "Souche effective": "effectiveVariant",
    "Souche déclarée": "declaredVariant",
}
ANALYSIS_REPEAT_POLICIES = {
    "1 fois par type de prélèvement": "oncePerSampleType",
    "1 fois par partie": "oncePerGame",
}
SAMPLE_RELEVANCE = {
    "Principal": "primary",
    "Complémentaire": "complementary",
}
ANALYSIS_SAMPLE_NATURES = {
    "Interprétable selon le contexte": "contextDependent",
}
DISEASE_COVERAGE_STATUSES = {
    "Validé pour PAT001": "validatedForPAT001",
    "Documentaire": "documentary",
    "Préparation à valider": "pendingValidation",
}
REAGENT_COLUMNS = {
    "EXP001 Réactif A": "EXP001",
    "EXP002 Réactif B": "EXP002",
    "EXP003 Réactif C": "EXP003",
    "EXP004 Réactif D": "EXP004",
    "EXP005 Réactif E": "EXP005",
    "EXP006 Réactif F": "EXP006",
}
OUTCOME_CODES = {
    "Dégradation": "deterioration",
    "État stationnaire": "stable",
    "Amélioration": "improvement",
    "Amélioration limitée": "limitedImprovement",
    "Rétablissement": "recovery",
    "Décès fictif": "fictionalDeath",
    "Complications": "complications",
}
RULE_LABEL_TARGETS = {
    ("EXP 0", "Négatif"): ("reagentResults", "0"),
    ("EXP 1", "Positif"): ("reagentResults", "1"),

    (0, "Inefficace"): ("treatmentLevels", "0"),
    (1, "Peu efficace"): ("treatmentLevels", "1"),
    (2, "Assez efficace"): ("treatmentLevels", "2"),
    (3, "Efficace"): ("treatmentLevels", "3"),

    ("RÉS C", "Contributif"): (
        "resultStatuses", "contributory"
    ),
    ("RÉS NC", "Non contributif"): (
        "resultStatuses", "nonContributory"
    ),
    ("RÉS NI", "Non interprétable"): (
        "resultStatuses", "uninterpretable"
    ),

    ("VERDICT", "Réussite"): ("verdicts", "success"),
    ("VERDICT", "Échec"): ("verdicts", "failure"),

    ("BILAN priorité 1", "Décès fictif"): (
        "specialOutcomes", "fictionalDeath"
    ),
    ("BILAN priorité 2", "Complications"): (
        "specialOutcomes", "complications"
    ),
}
PATIENT_DIFFICULTIES = {
    "Intermédiaire": "intermediate",
}
MANIFESTATION_OBTAINING_METHODS = {
    "Lire": "read",
    "Observer": "observe",
    "Interroger": "interview",
    "Mesurer": "measure",
}
CLUE_CATEGORIES = {
    "Document": "document",
    "Témoignage": "testimony",
    "Objet": "object",
}
CLUE_RELEVANCE = {
    "Déterminant": "decisive",
    "Complémentaire": "complementary",
    "Distracteur": "distractor",
}
PATIENT_SAMPLE_RELEVANCE = {
    "Principal": "primary",
    "Complémentaire": "complementary",
    "Non contributif": "nonContributory",
}
C5_RESULT_KINDS = {
    "Quantitatif": "number",
    "Textuel": "text",
    "Qualitatif": "qualitative",
}
RESULT_STATUSES = {
    "Contributif": "contributory",
    "Non contributif": "nonContributory",
    "Non interprétable": "uninterpretable",
}
HINT_ACTIVITIES = {
    "Hypothèses": "hypotheses",
    "Domicile": "home",
    "Prélèvements": "sampling",
    "Espèce": "speciesIdentification",
    "Souche": "variantIdentification",
    "Traitement": "treatmentChoice",
}
HINT_TRIGGERS = {
    "À la demande": "onRequest",
}
TIME_ZONES = {
    "Normale": "normal",
    "Critique": "critical",
    "Fatale": "fatal",
}
VERDICT_EXPECTATIONS = {
    "Réussite": ("success", False),
    "Réussite (nuancée)": ("success", True),
    "Échec": ("failure", False),
}


def read_table(worksheet):
    row_iterator = worksheet.iter_rows(values_only=True)
    headers = next(row_iterator)
    records = []

    for values in row_iterator:
        if all(value is None or value == "" for value in values):
            continue

        record = dict(zip(headers, values))
        records.append(record)

    return records


def split_synonyms(value):
    if value is None or value == "":
        return []

    return [
        synonym.strip()
        for synonym in value.split(";")
        if synonym.strip()
    ]


def parse_source_ids(value):
    if value is None or value == "":
        return []

    source_ids = []

    for reference in value.split(";"):
        reference = reference.strip()

        match = re.fullmatch(
            r"SRC(\d{2})(?:\s*[-–—]\s*(?:SRC)?(\d{2}))?",
            reference,
        )

        if match is None:
            raise ValueError(
                f"Référence bibliographique non reconnue : {reference!r}"
            )

        start = int(match.group(1))
        end = int(match.group(2) or match.group(1))

        if end < start:
            raise ValueError(
                f"Plage bibliographique inversée : {reference!r}"
            )

        for number in range(start, end + 1):
            source_id = f"SRC{number:02d}"

            if source_id not in source_ids:
                source_ids.append(source_id)

    return source_ids


def convert_common_names(value):
    if value is None or value == "":
        return []

    value = value.strip()

    if value in COMMON_NAME_OVERRIDES:
        return COMMON_NAME_OVERRIDES[value].copy()

    if any(marker in value for marker in (";", "(", ")", ":")):
        raise ValueError(
            f"Nom usuel ou commentaire à examiner : {value!r}"
        )

    return [value]


def convert_diseases(records):
    diseases = {}

    for record in records:
        disease_id = record["ID maladie"]

        if not disease_id:
            raise ValueError("Une maladie ne possède pas d’identifiant.")

        if disease_id in diseases:
            raise ValueError(
                f"Identifiant de maladie dupliqué : {disease_id}"
            )

        diseases[disease_id] = {
            "name": record["Nom"],
            "synonyms": split_synonyms(record["Synonymes"]),
            "description": record["Description"],
            "organsAndSystems": record["Organes / systèmes"],
            "transmission": record["Transmission"],
            "contamination": record["Contamination"],
            "incubation": record["Incubation"],
            "geographicDistribution": record["Répartition géographique"],
            "riskFactors": record["Facteurs de risque"],
            "treatmentPrinciples": record["Traitement : principe"],
            "prevention": record["Prévention"],
            "complications": record["Complications"],
            "sourceIds": parse_source_ids(record["Sources"]),
        }

    return diseases


def convert_sources(records):
    sources = {}

    for record in records:
        source_id = record["ID source"]

        if not source_id:
            raise ValueError("Une source ne possède pas d’identifiant.")

        if source_id in sources:
            raise ValueError(
                f"Identifiant de source dupliqué : {source_id}"
            )

        source = {
            "organization": record["Organisme"],
            "title": record["Document"],
            "url": record["URL"],
        }

        consultation_date = record["Consultée le"]

        if consultation_date is not None:
            source["accessedOn"] = consultation_date.date().isoformat()

        sources[source_id] = source

    return sources


def convert_species(records):
    species = {}

    for record in records:
        species_id = record["ID espèce"]

        if not species_id:
            raise ValueError("Une espèce ne possède pas d’identifiant.")

        if species_id in species:
            raise ValueError(
                f"Identifiant d’espèce dupliqué : {species_id}"
            )

        species[species_id] = {
            "scientificName": record["Nom scientifique"],
            "commonNames": convert_common_names(
                record["Nom usuel / synonyme"]
            ),
            "sourceIds": parse_source_ids(record["Sources"]),
        }

    return species


def convert_manifestations(records):
    manifestations = {}

    for record in records:
        manifestation_id = record["ID manifestation"]

        if not manifestation_id:
            raise ValueError(
                "Une manifestation ne possède pas d’identifiant."
            )

        if manifestation_id in manifestations:
            raise ValueError(
                f"Identifiant de manifestation dupliqué : "
                f"{manifestation_id}"
            )

        manifestation = {
            "name": record["Nom"],
            "category": MANIFESTATION_CATEGORIES[record["Catégorie"]],
            "valueType": VALUE_TYPES[record["Type de valeur"]],
        }

        description = record.get("Description")

        if description is not None and description != "":
            manifestation["description"] = description

        unit = record["Unité"]

        if unit is not None and unit != "":
            manifestation["unit"] = unit

        manifestations[manifestation_id] = manifestation

    return manifestations


def convert_exams(records):
    exams = {}

    for record in records:
        exam_id = record["ID examen"]

        if not exam_id:
            raise ValueError(
                "Un examen documentaire ne possède pas d’identifiant."
            )

        if exam_id in exams:
            raise ValueError(
                f"Identifiant d’examen documentaire dupliqué : {exam_id}"
            )

        exams[exam_id] = {
            "name": record["Nom"],
            "category": EXAM_CATEGORIES[record["Catégorie"]],
            "objective": record["Objectif"],
        }

    return exams


def convert_disease_species(records):
    relations = []
    seen_pairs = set()

    for record in records:
        disease_id = record["ID maladie"]
        species_id = record["ID espèce"]

        if not disease_id or not species_id:
            raise ValueError(
                "Une relation maladie–espèce possède un identifiant vide."
            )

        pair = (disease_id, species_id)

        if pair in seen_pairs:
            raise ValueError(
                f"Relation maladie–espèce dupliquée : {pair}"
            )

        seen_pairs.add(pair)

        relations.append({
            "diseaseId": disease_id,
            "speciesId": species_id,
            "role": record["Rôle"],
            "sourceIds": parse_source_ids(record["Sources"]),
        })

    return relations


def convert_disease_manifestations(records):
    relations = []
    seen_pairs = set()

    for record in records:
        disease_id = record["ID maladie"]
        manifestation_id = record["ID manifestation"]

        if not disease_id or not manifestation_id:
            raise ValueError(
                "Une relation maladie–manifestation "
                "possède un identifiant vide."
            )

        pair = (disease_id, manifestation_id)

        if pair in seen_pairs:
            raise ValueError(
                f"Relation maladie–manifestation dupliquée : {pair}"
            )

        seen_pairs.add(pair)

        relations.append({
            "diseaseId": disease_id,
            "manifestationId": manifestation_id,
            "frequency": MANIFESTATION_FREQUENCIES[
                record["Fréquence"]
            ],
            "sourceIds": parse_source_ids(record["Sources"]),
        })

    return relations


def convert_disease_exams(records):
    relations = []
    seen_pairs = set()

    for record in records:
        disease_id = record["ID maladie"]
        exam_id = record["ID examen"]

        if not disease_id or not exam_id:
            raise ValueError(
                "Une relation maladie–examen possède un identifiant vide."
            )

        pair = (disease_id, exam_id)

        if pair in seen_pairs:
            raise ValueError(
                f"Relation maladie–examen dupliquée : {pair}"
            )

        seen_pairs.add(pair)

        relations.append({
            "diseaseId": disease_id,
            "examId": exam_id,
            "role": record["Rôle"],
            "sourceIds": parse_source_ids(record["Sources"]),
        })

    return relations


def convert_encyclopedia(workbook):
    return {
        "diseases": convert_diseases(
            read_table(workbook["Maladies"])
        ),
        "species": convert_species(
            read_table(workbook["Bactéries"])
        ),
        "manifestations": convert_manifestations(
            read_table(workbook["Symptômes"])
        ),
        "exams": convert_exams(
            read_table(workbook["Examens"])
        ),
        "sources": convert_sources(
            read_table(workbook["Sources"])
        ),
        "diseaseSpecies": convert_disease_species(
            read_table(workbook["Maladie_Bactérie"])
        ),
        "diseaseManifestations": convert_disease_manifestations(
            read_table(workbook["Maladie_Symptôme"])
        ),
        "diseaseExams": convert_disease_exams(
            read_table(workbook["Maladie_Examen"])
        ),
    }


def convert_sample_types(records):
    sample_types = {}

    for record in records:
        sample_type_id = record["ID type"]

        if not sample_type_id:
            raise ValueError(
                "Un type de prélèvement ne possède pas d’identifiant."
            )

        if sample_type_id in sample_types:
            raise ValueError(
                f"Identifiant de type de prélèvement dupliqué : "
                f"{sample_type_id}"
            )

        sample_types[sample_type_id] = {
            "name": record["Prélèvement"],
            "category": SAMPLE_CATEGORIES[record["Catégorie"]],
        }

    return sample_types


def convert_analyses(records):
    analyses = {}

    for record in records:
        analysis_id = record["ID analyse"]

        if not analysis_id:
            raise ValueError(
                "Une analyse ne possède pas d’identifiant."
            )

        if analysis_id in analyses:
            raise ValueError(
                f"Identifiant d’analyse dupliqué : {analysis_id}"
            )

        analysis = {
            "name": record["Nom"],
            "chapterId": record["Chapitre"],
            "costHours": record["Coût (h)"],
            "resultKind": ANALYSIS_RESULT_KINDS[
                record["Type de résultat"]
            ],
            "resultSource": ANALYSIS_RESULT_SOURCES[
                record["Source du résultat"]
            ],
            "repeatPolicy": ANALYSIS_REPEAT_POLICIES[
                record["Répétition"]
            ],
            "objective": record["Objectif"],
        }

        exam_id = record["ID examen documentaire"]

        if exam_id is not None and exam_id != "":
            analysis["documentaryExamId"] = exam_id

        unit = record["Unité"]

        if unit is not None and unit != "":
            analysis["unit"] = unit

        analyses[analysis_id] = analysis

    return analyses


def convert_disease_sample_types(records):
    relations = []
    seen_pairs = set()

    for record in records:
        disease_id = record["ID maladie"]
        sample_type_id = record["ID prélèvement"]

        if not disease_id or not sample_type_id:
            raise ValueError(
                "Une relation maladie–prélèvement "
                "possède un identifiant vide."
            )

        pair = (disease_id, sample_type_id)

        if pair in seen_pairs:
            raise ValueError(
                f"Relation maladie–prélèvement dupliquée : {pair}"
            )

        seen_pairs.add(pair)

        relations.append({
            "diseaseId": disease_id,
            "sampleTypeId": sample_type_id,
            "relevance": SAMPLE_RELEVANCE[
                record["Pertinence générale"]
            ],
        })

    return relations


def convert_analysis_sample_types(records):
    relations = []
    seen_pairs = set()

    for record in records:
        analysis_id = record["ID analyse"]
        sample_type_id = record["ID prélèvement"]

        if not analysis_id or not sample_type_id:
            raise ValueError(
                "Une relation analyse–prélèvement "
                "possède un identifiant vide."
            )

        pair = (analysis_id, sample_type_id)

        if pair in seen_pairs:
            raise ValueError(
                f"Relation analyse–prélèvement dupliquée : {pair}"
            )

        seen_pairs.add(pair)

        relations.append({
            "analysisId": analysis_id,
            "sampleTypeId": sample_type_id,
            "interpretability": ANALYSIS_SAMPLE_NATURES[
                record["Nature générale"]
            ],
        })

    return relations


def convert_disease_coverage(records):
    coverage = {}

    for record in records:
        disease_id = record["ID maladie"]

        if not disease_id:
            raise ValueError(
                "Une ligne de couverture ne possède pas "
                "d’identifiant de maladie."
            )

        if disease_id in coverage:
            raise ValueError(
                f"Couverture de maladie dupliquée : {disease_id}"
            )

        coverage[disease_id] = {
            "status": DISEASE_COVERAGE_STATUSES[record["Statut"]],
        }

    return coverage


def convert_reagents(records):
    reagents = {}

    for record in records:
        reagent_id = record["ID réactif"]

        if not reagent_id:
            raise ValueError(
                "Un réactif ne possède pas d’identifiant."
            )

        if reagent_id in reagents:
            raise ValueError(
                f"Identifiant de réactif dupliqué : {reagent_id}"
            )

        if record["Nature"] != "Fictif":
            raise ValueError(
                f"Le réactif {reagent_id} doit être explicitement fictif."
            )

        reagents[reagent_id] = {
            "name": record["Nom"],
            "fictional": True,
        }

    return reagents


def convert_treatment_groups(records):
    groups = {}

    for record in records:
        group_id = record["ID groupe ludique"]

        if not group_id:
            raise ValueError(
                "Un groupe ludique ne possède pas d’identifiant."
            )

        if group_id in groups:
            raise ValueError(
                f"Identifiant de groupe ludique dupliqué : {group_id}"
            )

        groups[group_id] = {
            "name": record["Groupe fictif"],
            "fictional": True,
        }

    return groups


def convert_treatments(records):
    treatments = {}

    for record in records:
        treatment_id = record["ID traitement"]

        if not treatment_id:
            raise ValueError(
                "Un traitement ne possède pas d’identifiant."
            )

        if treatment_id in treatments:
            raise ValueError(
                f"Identifiant de traitement dupliqué : {treatment_id}"
            )

        group_id = record["ID groupe ludique"]

        if not group_id:
            raise ValueError(
                f"Le traitement {treatment_id} ne possède pas de groupe."
            )

        treatments[treatment_id] = {
            "name": record["Nom fictif"],
            "groupId": group_id,
            "fictional": True,
        }

    return treatments


def convert_variants(records):
    variants = {}

    for record in records:
        variant_id = record["ID souche"]
        species_id = record["ID espèce"]

        if not variant_id or not species_id:
            raise ValueError(
                "Une variante possède un identifiant "
                "ou un rattachement d’espèce vide."
            )

        if variant_id in variants:
            raise ValueError(
                f"Identifiant de variante dupliqué : {variant_id}"
            )

        if record["Nature"] != "Fictif":
            raise ValueError(
                f"La variante {variant_id} doit être explicitement fictive."
            )

        variants[variant_id] = {
            "speciesId": species_id,
            "designation": record["Désignation"],
            "fictional": True,
        }

    return variants


def convert_variant_signatures(records):
    signatures = []
    seen_pairs = set()

    for record in records:
        variant_id = record["ID souche"]

        if not variant_id:
            raise ValueError(
                "Une signature ne possède pas d’identifiant de variante."
            )

        for column_name, reagent_id in REAGENT_COLUMNS.items():
            pair = (variant_id, reagent_id)

            if pair in seen_pairs:
                raise ValueError(
                    f"Relation variante–réactif dupliquée : {pair}"
                )

            value = record[column_name]

            if type(value) is not int or value not in (0, 1):
                raise ValueError(
                    f"Valeur binaire invalide pour {pair} : {value!r}"
                )

            seen_pairs.add(pair)

            signatures.append({
                "variantId": variant_id,
                "reagentId": reagent_id,
                "value": value,
            })

    return signatures


def convert_variant_treatments(records):
    relations = []
    seen_pairs = set()

    for record in records:
        variant_id = record["ID souche"]
        treatment_id = record["ID traitement fictif"]

        if not variant_id or not treatment_id:
            raise ValueError(
                "Une relation variante–traitement "
                "possède un identifiant vide."
            )

        pair = (variant_id, treatment_id)

        if pair in seen_pairs:
            raise ValueError(
                f"Relation variante–traitement dupliquée : {pair}"
            )

        level = record["Niveau ludique (0–3)"]

        if type(level) is not int or level not in (0, 1, 2, 3):
            raise ValueError(
                f"Niveau ludique invalide pour {pair} : {level!r}"
            )

        seen_pairs.add(pair)

        relations.append({
            "variantId": variant_id,
            "treatmentId": treatment_id,
            "level": level,
        })

    return relations


def convert_species_substitutions(records):
    substitutions = {}

    for record in records:
        species_id = record["ID espèce"]
        variant_id = record["Souche de substitution"]

        if not species_id or not variant_id:
            raise ValueError(
                "Une substitution possède un identifiant "
                "d’espèce ou de variante vide."
            )

        if species_id in substitutions:
            raise ValueError(
                f"Substitution d’espèce dupliquée : {species_id}"
            )

        substitutions[species_id] = {
            "variantId": variant_id,
        }

    return substitutions


def convert_species_descriptions(records):
    descriptions = {}

    for record in records:
        species_id = record["ID espèce"]

        if not species_id:
            raise ValueError(
                "Une description ne possède pas d’identifiant d’espèce."
            )

        if species_id in descriptions:
            raise ValueError(
                f"Description d’espèce dupliquée : {species_id}"
            )

        description = record["Caractère descriptif pour les élèves"]

        if not isinstance(description, str) or not description.strip():
            raise ValueError(
                f"Description d’espèce vide ou invalide : {species_id}"
            )

        descriptions[species_id] = {
            "description": description,
        }

    return descriptions


def convert_outcome_levels(records):
    outcomes = []
    seen_pairs = set()

    for record in records:
        level = record["Niveau réel"]

        if type(level) is not int or level not in (0, 1, 2, 3):
            raise ValueError(
                f"Niveau de bilan invalide : {level!r}"
            )

        for zone, column in (
            ("normal", "Zone normale"),
            ("critical", "Zone critique"),
        ):
            pair = (level, zone)

            if pair in seen_pairs:
                raise ValueError(
                    f"Relation niveau–zone dupliquée : {pair}"
                )

            label = record[column]
            seen_pairs.add(pair)

            outcomes.append({
                "level": level,
                "zone": zone,
                "outcome": OUTCOME_CODES[label],
                "label": label,
            })

    return outcomes


def convert_references(workbook):
    return {
        "sampleTypes": convert_sample_types(
            read_table(workbook["Prélèvements"])
        ),
        "analyses": convert_analyses(
            read_table(workbook["Analyses"])
        ),
        "manifestations": convert_manifestations(
            read_table(workbook["Manifestations_compl"])
        ),
        "diseaseSampleTypes": convert_disease_sample_types(
            read_table(workbook["Maladie_Prélèvement"])
        ),
        "analysisSampleTypes": convert_analysis_sample_types(
            read_table(workbook["Analyse_Prélèvement"])
        ),
        "diseaseCoverage": convert_disease_coverage(
            read_table(workbook["Couverture_maladies"])
        ),
        "reagents": convert_reagents(
            read_table(workbook["Substrats"])
        ),
        "treatmentGroups": convert_treatment_groups(
            read_table(workbook["Familles_AB"])
        ),
        "treatments": convert_treatments(
            read_table(workbook["Antibiotiques"])
        ),
        "speciesDescriptions": convert_species_descriptions(
            read_table(workbook["Espèces_jeu"])
        ),
        "labels": convert_rule_labels(
            read_table(workbook["Codes_règles"])
        ),
    }


def convert_simulation(workbook):
    variant_records = read_table(workbook["Souches"])

    return {
        "variants": convert_variants(variant_records),
        "variantSignatures": convert_variant_signatures(
            variant_records
        ),
        "variantTreatments": convert_variant_treatments(
            read_table(workbook["Souche_Antibiotique"])
        ),
        "speciesSubstitutions": convert_species_substitutions(
            read_table(workbook["Espèces_jeu"])
        ),
        "outcomeLevels": convert_outcome_levels(
            read_table(workbook["Bilan_niveaux"])
        ),
    }


def convert_rule_labels(records):
    labels = {
        "reagentResults": {},
        "treatmentLevels": {},
        "resultStatuses": {},
        "verdicts": {},
        "specialOutcomes": {},
    }

    for record in records:
        label = record["Libellé"]
        source_key = (record["Code / valeur"], label)

        if source_key not in RULE_LABEL_TARGETS:
            raise ValueError(
                f"Libellé de règle non reconnu : {source_key!r}"
            )

        group, code = RULE_LABEL_TARGETS[source_key]

        if code in labels[group]:
            raise ValueError(
                f"Libellé de règle dupliqué : {group}/{code}"
            )

        labels[group][code] = label

    return labels


def index_patient_fields(records):
    fields = {}

    for record in records:
        field_name = record["Champ"]

        if not field_name:
            raise ValueError(
                "Une ligne du patient ne possède pas de nom de champ."
            )

        if field_name in fields:
            raise ValueError(
                f"Champ du patient dupliqué : {field_name}"
            )

        fields[field_name] = record["Valeur"]

    return fields


def convert_patient_profile(fields):
    return {
        "firstName": fields["Prénom"],
        "lastName": fields["Nom"],
        "ageYears": fields["Âge"],
        "sex": fields["Sexe"],
        "occupation": fields["Profession"],
        "familySituation": fields["Situation familiale"],
        "housing": fields["Logement"],
        "habits": fields["Habitudes"],
        "difficulty": PATIENT_DIFFICULTIES[fields["Difficulté"]],
        "presentation": fields["Présentation"],
        "admissionReason": fields["Motif hospitalisation"],
        "medicalHistory": fields["Antécédents"],
        "knownChronicCondition": fields["Maladie chronique connue"],
        "regularTreatment": fields["Traitement habituel"],
        "consciousness": fields["Conscience"],
    }


def convert_patient_parameters(fields):
    return {
        "truth": {
            "diseaseId": fields["ID maladie réelle"],
            "variantId": fields["ID souche réelle"],
        },
        "timeBudget": {
            "initialHours": fields["Capital initial"],
            "criticalConsumedHours": fields["Seuil critique (consommé)"],
            "fatalConsumedHours": fields["Seuil fatal (consommé)"],
        },
        "requiredHypothesisCount": fields["Hypothèses"],
        "maxTreatmentsPerTest": fields["Traitements maximum"],
    }


def parse_boolean(value):
    if type(value) is bool:
        return value

    if type(value) is int and value in (0, 1):
        return value == 1

    if isinstance(value, str):
        text = value.strip()

        if text in ("Oui", "Non"):
            return text == "Oui"

    raise ValueError(
        f"Valeur booléenne non reconnue : {value!r}"
    )


def convert_patient_manifestations(records, patient_id):
    manifestations = {}

    for record in records:
        if record["ID patient"] != patient_id:
            raise ValueError(
                "Une manifestation référence un autre patient."
            )

        manifestation_id = record["ID manifestation"]

        if not manifestation_id:
            raise ValueError(
                "Une manifestation du patient possède un identifiant vide."
            )

        if manifestation_id in manifestations:
            raise ValueError(
                f"Manifestation du patient dupliquée : {manifestation_id}"
            )

        value_type = VALUE_TYPES[record["Type"]]
        value = record["Valeur"]

        if value_type == "boolean":
            value = parse_boolean(value)

        manifestations[manifestation_id] = {
            "value": value,
            "obtainedBy": MANIFESTATION_OBTAINING_METHODS[
                record["Obtention"]
            ],
            "detail": record["Précision accessible"],
        }

    return manifestations


def convert_patient_interview(records, patient_id):
    questions = {}

    for record in records:
        if record["ID patient"] != patient_id:
            raise ValueError(
                "Une question référence un autre patient."
            )

        question_id = record["ID question"]

        if not question_id:
            raise ValueError(
                "Une question possède un identifiant vide."
            )

        if question_id in questions:
            raise ValueError(
                f"Question du patient dupliquée : {question_id}"
            )

        questions[question_id] = {
            "question": record["Question"],
            "answer": record["Réponse"],
        }

    return questions


def convert_patient_hypotheses(records, patient_id):
    hypotheses = {}

    for record in records:
        if record["ID patient"] != patient_id:
            raise ValueError(
                "Une hypothèse référence un autre patient."
            )

        disease_id = record["ID maladie"]

        if not disease_id:
            raise ValueError(
                "Une hypothèse possède un identifiant de maladie vide."
            )

        if disease_id in hypotheses:
            raise ValueError(
                f"Hypothèse du patient dupliquée : {disease_id}"
            )

        hypotheses[disease_id] = {
            "acceptableInC1": parse_boolean(record["Recevable en C1"]),
        }

    return hypotheses


def convert_patient_clues(records, patient_id):
    clues = {}

    for record in records:
        if record["ID patient"] != patient_id:
            raise ValueError(
                "Un indice référence un autre patient."
            )

        clue_id = record["ID indice"]

        if not clue_id:
            raise ValueError(
                "Un indice possède un identifiant vide."
            )

        if clue_id in clues:
            raise ValueError(
                f"Indice du patient dupliqué : {clue_id}"
            )

        clues[clue_id] = {
            "room": record["Pièce"],
            "title": record["Objet / titre"],
            "category": CLUE_CATEGORIES[record["Catégorie"]],
            "content": record["Information accessible"],
        }

    return clues


def convert_patient_clue_annotations(records, patient_id):
    annotations = {}

    for record in records:
        if record["ID patient"] != patient_id:
            raise ValueError(
                "Une annotation d’indice référence un autre patient."
            )

        clue_id = record["ID indice"]

        if not clue_id:
            raise ValueError(
                "Une annotation d’indice possède un identifiant vide."
            )

        if clue_id in annotations:
            raise ValueError(
                f"Annotation d’indice dupliquée : {clue_id}"
            )

        annotation = {
            "relevance": CLUE_RELEVANCE[
                record["Pertinence interne"]
            ],
        }

        disease_id = record["Maladie associée"]

        if disease_id is not None and disease_id != "":
            annotation["associatedDiseaseId"] = disease_id

        annotations[clue_id] = annotation

    return annotations


def convert_patient_sample_types(records, patient_id):
    sample_types = {}

    for record in records:
        if record["ID patient"] != patient_id:
            raise ValueError(
                "Un prélèvement référence un autre patient."
            )

        sample_type_id = record["ID type"]

        if not sample_type_id:
            raise ValueError(
                "Un prélèvement du patient possède un identifiant vide."
            )

        if sample_type_id in sample_types:
            raise ValueError(
                f"Prélèvement du patient dupliqué : {sample_type_id}"
            )

        sample_types[sample_type_id] = {
            "selectable": parse_boolean(record["Sélectionnable"]),
            "relevance": PATIENT_SAMPLE_RELEVANCE[
                record["Pertinence interne"]
            ],
        }

    return sample_types


def convert_patient_c5_results(records, patient_id):
    results = []
    seen_pairs = set()

    for record in records:
        if record["ID patient"] != patient_id:
            raise ValueError(
                "Un résultat C5 référence un autre patient."
            )

        analysis_id = record["ID analyse"]
        sample_type_id = record["ID prélèvement"]

        if not analysis_id or not sample_type_id:
            raise ValueError(
                "Un résultat C5 possède un identifiant vide."
            )

        pair = (analysis_id, sample_type_id)

        if pair in seen_pairs:
            raise ValueError(
                f"Résultat C5 dupliqué : {pair}"
            )

        result_kind = C5_RESULT_KINDS[record["Type de résultat"]]

        result = {
            "analysisId": analysis_id,
            "sampleTypeId": sample_type_id,
            "resultKind": result_kind,
            "content": record["Résultat accessible"],
            "status": RESULT_STATUSES[record["Pertinence interne"]],
        }

        value = record["Valeur numérique"]
        unit = record["Unité"]

        if result_kind == "number":
            if type(value) not in (int, float) or not isfinite(value):
                raise ValueError(
                    f"Valeur numérique C5 invalide pour {pair} : {value!r}"
                )

            if not isinstance(unit, str) or not unit.strip():
                raise ValueError(
                    f"Unité C5 absente ou invalide pour {pair}"
                )

            result["value"] = value
            result["unit"] = unit

        elif value not in (None, "") or unit not in (None, ""):
            raise ValueError(
                f"Données numériques inattendues pour {pair}"
            )

        seen_pairs.add(pair)
        results.append(result)

    return results


def convert_patient_testable_treatments(records, patient_id):
    treatments = {}

    for record in records:
        if record["ID patient"] != patient_id:
            raise ValueError(
                "Un traitement testable référence un autre patient."
            )

        treatment_id = record["ID traitement fictif"]

        if not treatment_id:
            raise ValueError(
                "Un traitement testable possède un identifiant vide."
            )

        if treatment_id in treatments:
            raise ValueError(
                f"Traitement testable dupliqué : {treatment_id}"
            )

        treatments[treatment_id] = {
            "testableInC7": parse_boolean(record["Testable en C7"]),
        }

    return treatments


def convert_patient_incompatibilities(records, patient_id):
    incompatibilities = {}

    for record in records:
        if record["ID patient"] != patient_id:
            raise ValueError(
                "Une incompatibilité référence un autre patient."
            )

        treatment_id = record["ID traitement fictif"]

        if not treatment_id:
            raise ValueError(
                "Une incompatibilité possède un identifiant "
                "de traitement vide."
            )

        if treatment_id in incompatibilities:
            raise ValueError(
                f"Incompatibilité dupliquée : {treatment_id}"
            )

        incompatibilities[treatment_id] = {
            "known": parse_boolean(record["Allergie fictive connue"]),
            "dossierText": record["Texte dossier"],
        }

    return incompatibilities


def convert_patient_hints(records, patient_id):
    hints = {}

    for record in records:
        if record["ID patient"] != patient_id:
            raise ValueError(
                "Une aide référence un autre patient."
            )

        hint_id = record["ID aide"]

        if not hint_id:
            raise ValueError(
                "Une aide possède un identifiant vide."
            )

        if hint_id in hints:
            raise ValueError(
                f"Aide du patient dupliquée : {hint_id}"
            )

        cost_hours = record["Coût (h)"]

        if (
            type(cost_hours) not in (int, float)
            or not isfinite(cost_hours)
            or cost_hours < 0
        ):
            raise ValueError(
                f"Coût d’aide invalide pour {hint_id} : {cost_hours!r}"
            )

        hints[hint_id] = {
            "chapterId": record["Chapitre"],
            "activity": HINT_ACTIVITIES[record["Activité"]],
            "text": record["Texte affiché"],
            "difficulty": PATIENT_DIFFICULTIES[record["Difficulté"]],
            "trigger": HINT_TRIGGERS[record["Déclenchement"]],
            "costHours": cost_hours,
        }

    return hints


def convert_patient_species_associations(records, patient_id):
    associations = {}

    for record in records:
        if record["ID patient"] != patient_id:
            raise ValueError(
                "Une association d’espèce référence un autre patient."
            )

        species_id = record["ID espèce"]

        if not species_id:
            raise ValueError(
                "Une association d’espèce possède un identifiant vide."
            )

        if species_id in associations:
            raise ValueError(
                f"Association d’espèce dupliquée : {species_id}"
            )

        associations[species_id] = {
            "chapterId": record["Chapitre"],
        }

    return associations


def convert_verdict_tests(records):
    tests = {}

    for record in records:
        test_id = record["ID test"]

        if not test_id:
            raise ValueError(
                "Un test de verdict possède un identifiant vide."
            )

        if test_id in tests:
            raise ValueError(
                f"Test de verdict dupliqué : {test_id}"
            )

        consumed_hours = record["Temps (h)"]

        if (
            type(consumed_hours) not in (int, float)
            or not isfinite(consumed_hours)
            or consumed_hours < 0
        ):
            raise ValueError(
                f"Temps invalide pour {test_id} : {consumed_hours!r}"
            )

        verdict, nuanced = VERDICT_EXPECTATIONS[
            record["Verdict attendu"]
        ]

        tests[test_id] = {
            "input": {
                "declaredSpeciesId": record["Espèce déclarée"],
                "declaredVariantId": record["Souche déclarée"],
                "treatmentId": record["Traitement fictif choisi"],
                "consumedHours": consumed_hours,
            },
            "expected": {
                "zone": TIME_ZONES[record["Zone attendue"]],
                "outcome": OUTCOME_CODES[record["Bilan attendu"]],
                "verdict": verdict,
                "nuanced": nuanced,
            },
        }

    return tests


def convert_path_tests(records):
    tests = {}

    for record in records:
        test_id = record["ID test"]

        if not test_id:
            raise ValueError(
                "Un parcours de test possède un identifiant vide."
            )

        if test_id in tests:
            raise ValueError(
                f"Parcours de test dupliqué : {test_id}"
            )

        tests[test_id] = {
            "chapterId": record["Chapitre"],
            "actionText": record["Action"],
            "expectedText": record["Attendu"],
            "rationale": record["Justification"],
        }

    return tests


def convert_patient_case(workbook, fields):
    patient_id = fields["ID patient"]

    return {
        "profile": convert_patient_profile(fields),
        "manifestations": convert_patient_manifestations(
            read_table(workbook["Manifestations"]), patient_id
        ),
        "interview": convert_patient_interview(
            read_table(workbook["Interrogatoire"]), patient_id
        ),
        "clues": convert_patient_clues(
            read_table(workbook["Domicile"]), patient_id
        ),
        "incompatibilities": convert_patient_incompatibilities(
            read_table(workbook["Allergies"]), patient_id
        ),
        "hints": convert_patient_hints(
            read_table(workbook["Aides"]), patient_id
        ),
    }


def convert_patient_internal(workbook, fields):
    patient_id = fields["ID patient"]

    return {
        "parameters": convert_patient_parameters(fields),
        "hypotheses": convert_patient_hypotheses(
            read_table(workbook["Hypothèses"]), patient_id
        ),
        "clueAnnotations": convert_patient_clue_annotations(
            read_table(workbook["Domicile"]), patient_id
        ),
        "sampleTypes": convert_patient_sample_types(
            read_table(workbook["Prélèvements"]), patient_id
        ),
        "c5Results": convert_patient_c5_results(
            read_table(workbook["Résultats_C5"]), patient_id
        ),
        "testableTreatments": convert_patient_testable_treatments(
            read_table(workbook["Antibiotiques_testables"]),
            patient_id,
        ),
        "speciesAssociations": convert_patient_species_associations(
            read_table(workbook["Candidats"]), patient_id
        ),
    }


def convert_patient_tests(workbook):
    return {
        "verdicts": convert_verdict_tests(
            read_table(workbook["Tests_verdict"])
        ),
        "paths": convert_path_tests(
            read_table(workbook["Tests_parcours"])
        ),
    }


def build_metadata(source_path, patient_fields=None):
    source_hash = hashlib.sha256(
        source_path.read_bytes()
    ).hexdigest().upper()

    metadata = {
        "schemaVersion": SCHEMA_VERSION,
        "sourceFiles": [
            {
                "name": source_path.name,
                "sha256": source_hash,
            }
        ],
    }

    if patient_fields is not None:
        metadata["patientId"] = patient_fields["ID patient"]
        metadata["patientVersion"] = patient_fields["Version"]

    return metadata


def build_document(data, metadata):
    if "metadata" in data:
        raise ValueError(
            "Les données contiennent déjà une propriété metadata."
        )

    return {
        "metadata": metadata,
        **data,
    }


def build_exports(source_directory):
    exports = {}

    for filename in SOURCE_FILES:
        source_path = source_directory / filename

        workbook = openpyxl.load_workbook(
            source_path,
            read_only=True,
            data_only=False,
        )

        try:
            if filename == "Dr_Maison_Encyclopedie.xlsx":
                metadata = build_metadata(source_path)

                exports["data/encyclopedia/catalog.json"] = (
                    build_document(
                        convert_encyclopedia(workbook), metadata
                    )
                )

            elif filename == "Dr_Maison_Referentiels_medicaux.xlsx":
                metadata = build_metadata(source_path)

                exports["data/references/catalog.json"] = build_document(
                    convert_references(workbook), metadata
                )
                exports["data/references/simulation.json"] = (
                    build_document(
                        convert_simulation(workbook), metadata
                    )
                )

            elif filename == "Dr_Maison_Patient_001.xlsx":
                fields = index_patient_fields(
                    read_table(workbook["Patient"])
                )
                metadata = build_metadata(source_path, fields)
                tests = convert_patient_tests(workbook)

                exports["data/patients/PAT001/case.json"] = (
                    build_document(
                        convert_patient_case(workbook, fields),
                        metadata,
                    )
                )
                exports["data/patients/PAT001/internal.json"] = (
                    build_document(
                        convert_patient_internal(workbook, fields),
                        metadata,
                    )
                )
                exports["tests/fixtures/PAT001/verdicts.json"] = (
                    build_document(
                        {"tests": tests["verdicts"]}, metadata
                    )
                )
                exports["tests/fixtures/PAT001/paths.json"] = (
                    build_document(
                        {"tests": tests["paths"]}, metadata
                    )
                )

        finally:
            workbook.close()

    return exports


def serialize_exports(exports):
    serialized = {}

    for relative_path, document in exports.items():
        serialized[relative_path] = json.dumps(
            document,
            ensure_ascii=False,
            indent=2,
            sort_keys=True,
            allow_nan=False,
        ) + "\n"

    return serialized


def write_exports(serialized, project_root):
    for relative_path, content in serialized.items():
        target_path = project_root / relative_path

        target_path.parent.mkdir(
            parents=True,
            exist_ok=True,
        )

        target_path.write_text(
            content,
            encoding="utf-8",
            newline="\n",
        )

        print(f"  Écrit : {relative_path}")


def parse_arguments():
    parser = argparse.ArgumentParser(
        description="Convertir les classeurs de données de DrMaison."
    )

    modes = parser.add_mutually_exclusive_group(required=True)

    modes.add_argument(
        "--dry-run",
        action="store_true",
        help="Préparer les exports JSON sans écrire de fichiers.",
    )
    modes.add_argument(
        "--write",
        action="store_true",
        help="Créer ou mettre à jour les sept exports JSON.",
    )

    return parser.parse_args()


def main():
    arguments = parse_arguments()

    project_root = Path(__file__).resolve().parents[2]
    exports = build_exports(project_root / "GDD")
    serialized = serialize_exports(exports)

    if arguments.dry_run:
        print(
            f"\nSimulation : {len(serialized)} exports JSON préparés."
        )

        for relative_path, content in serialized.items():
            size_bytes = len(content.encode("utf-8"))
            print(f"  {relative_path} : {size_bytes} octets")

        print("\nAucun fichier écrit.")

    elif arguments.write:
        print("\nÉcriture des exports JSON :")
        write_exports(serialized, project_root)
        print(f"\n{len(serialized)} fichiers JSON écrits.")

if __name__ == "__main__":
    main()
