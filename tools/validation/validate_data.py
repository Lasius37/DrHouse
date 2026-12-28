import json
import re

from math import isfinite
from pathlib import Path
from datetime import date
from urllib.parse import urlsplit


def text_fields(names):
    return {name: str for name in names.split()}


DATA_FILES = (
    "data/encyclopedia/catalog.json",
    "data/references/catalog.json",
    "data/references/simulation.json",
    "data/patients/PAT001/case.json",
    "data/patients/PAT001/internal.json",
    "tests/fixtures/PAT001/verdicts.json",
    "tests/fixtures/PAT001/paths.json",
)
ENCYCLOPEDIA_SOURCE = "Dr_Maison_Encyclopedie.xlsx"
REFERENCES_SOURCE = "Dr_Maison_Referentiels_medicaux.xlsx"
PATIENT_SOURCE = "Dr_Maison_Patient_001.xlsx"
DOCUMENT_SOURCES = {
    "data/encyclopedia/catalog.json": ENCYCLOPEDIA_SOURCE,
    "data/references/catalog.json": REFERENCES_SOURCE,
    "data/references/simulation.json": REFERENCES_SOURCE,
    "data/patients/PAT001/case.json": PATIENT_SOURCE,
    "data/patients/PAT001/internal.json": PATIENT_SOURCE,
    "tests/fixtures/PAT001/verdicts.json": PATIENT_SOURCE,
    "tests/fixtures/PAT001/paths.json": PATIENT_SOURCE,
}
EXPECTED_SOURCE_HASHES = {
    ENCYCLOPEDIA_SOURCE: (
        "A5FEA3D4D29ED1C90B66DFBB4630EDC0892A71044410674119357E7E1DC968EF"
    ),
    REFERENCES_SOURCE: (
        "423474A06F343CCBB7BE4E3E330D054256A66F79B8CF719C03409EC38F25FCD9"
    ),
    PATIENT_SOURCE: (
        "D1E02DD5710D5AC08F9A8CBEA8222B22DA8EB8AA209529B6EF231CD893CE1B68"
    ),
}
DOCUMENT_COLLECTION_TYPES = {
    "data/encyclopedia/catalog.json": {
        "diseases": dict,
        "species": dict,
        "manifestations": dict,
        "exams": dict,
        "sources": dict,
        "diseaseSpecies": list,
        "diseaseManifestations": list,
        "diseaseExams": list,
    },
    "data/references/catalog.json": {
        "sampleTypes": dict,
        "analyses": dict,
        "manifestations": dict,
        "diseaseSampleTypes": list,
        "analysisSampleTypes": list,
        "diseaseCoverage": dict,
        "reagents": dict,
        "treatmentGroups": dict,
        "treatments": dict,
        "speciesDescriptions": dict,
        "labels": dict,
    },
    "data/references/simulation.json": {
        "variants": dict,
        "variantSignatures": list,
        "variantTreatments": list,
        "speciesSubstitutions": dict,
        "outcomeLevels": list,
    },
    "data/patients/PAT001/case.json": {
        "profile": dict,
        "manifestations": dict,
        "interview": dict,
        "clues": dict,
        "incompatibilities": dict,
        "hints": dict,
    },
    "data/patients/PAT001/internal.json": {
        "parameters": dict,
        "hypotheses": dict,
        "clueAnnotations": dict,
        "sampleTypes": dict,
        "c5Results": list,
        "testableTreatments": dict,
        "speciesAssociations": dict,
    },
    "tests/fixtures/PAT001/verdicts.json": {
        "tests": dict,
    },
    "tests/fixtures/PAT001/paths.json": {
        "tests": dict,
    },
}
DOCUMENT_COLLECTION_COUNTS = {
    "data/encyclopedia/catalog.json": {
        "diseases": 40,
        "species": 48,
        "manifestations": 88,
        "exams": 26,
        "sources": 66,
        "diseaseSpecies": 87,
        "diseaseManifestations": 226,
        "diseaseExams": 90,
    },
    "data/references/catalog.json": {
        "sampleTypes": 20,
        "analyses": 9,
        "manifestations": 10,
        "diseaseSampleTypes": 50,
        "analysisSampleTypes": 44,
        "diseaseCoverage": 40,
        "reagents": 6,
        "treatmentGroups": 6,
        "treatments": 6,
        "speciesDescriptions": 48,
        "labels": 5,
    },
    "data/references/simulation.json": {
        "variants": 192,
        "variantSignatures": 1152,
        "variantTreatments": 1152,
        "speciesSubstitutions": 48,
        "outcomeLevels": 8,
    },
    "data/patients/PAT001/case.json": {
        "manifestations": 18,
        "interview": 5,
        "clues": 12,
        "incompatibilities": 1,
        "hints": 6,
    },
    "data/patients/PAT001/internal.json": {
        "hypotheses": 4,
        "clueAnnotations": 12,
        "sampleTypes": 20,
        "c5Results": 140,
        "testableTreatments": 6,
        "speciesAssociations": 6,
    },
    "tests/fixtures/PAT001/verdicts.json": {
        "tests": 17,
    },
    "tests/fixtures/PAT001/paths.json": {
        "tests": 20,
    },
}
DOCUMENT_IDENTIFIER_PATTERNS = {
    "data/encyclopedia/catalog.json": {
        "diseases": r"MAL[0-9]{2}",
        "species": r"BAC[0-9]{2}",
        "manifestations": r"SYM[0-9]{2}",
        "exams": r"EXA[0-9]{2}",
        "sources": r"SRC[0-9]{2}",
    },
    "data/references/catalog.json": {
        "sampleTypes": r"PRL[0-9]{3}",
        "analyses": r"ANA[0-9]{3}",
        "manifestations": r"SYM[0-9]{2}",
        "diseaseCoverage": r"MAL[0-9]{2}",
        "reagents": r"EXP[0-9]{3}",
        "treatmentGroups": r"GRP[0-9]{3}",
        "treatments": r"TRT[0-9]{3}",
        "speciesDescriptions": r"BAC[0-9]{2}",
    },
    "data/references/simulation.json": {
        "variants": r"[A-Za-z][A-Za-z0-9]*-S0[1-4]",
        "speciesSubstitutions": r"BAC[0-9]{2}",
    },
    "data/patients/PAT001/case.json": {
        "manifestations": r"SYM[0-9]{2}",
        "interview": r"INT[0-9]{3}",
        "clues": r"IND[0-9]{3}",
        "incompatibilities": r"TRT[0-9]{3}",
        "hints": r"AID[0-9]{3}",
    },
    "data/patients/PAT001/internal.json": {
        "hypotheses": r"MAL[0-9]{2}",
        "clueAnnotations": r"IND[0-9]{3}",
        "sampleTypes": r"PRL[0-9]{3}",
        "testableTreatments": r"TRT[0-9]{3}",
        "speciesAssociations": r"BAC[0-9]{2}",
    },
    "tests/fixtures/PAT001/verdicts.json": {
        "tests": r"T[0-9]{2}",
    },
    "tests/fixtures/PAT001/paths.json": {
        "tests": r"P[0-9]{2}",
    },
}
REFERENCE_ENTITY_FIELDS = {
    "sampleTypes": {
        "name": str,
        "category": str,
    },
    "diseaseCoverage": {
        "status": str,
    },
    "reagents": {
        "name": str,
        "fictional": bool,
    },
    "treatmentGroups": {
        "name": str,
        "fictional": bool,
    },
    "treatments": {
        "name": str,
        "groupId": str,
        "fictional": bool,
    },
    "speciesDescriptions": {
        "description": str,
    },
}
REFERENCE_ENUM_VALUES = {
    "sampleTypes": {
        "category": {
            "blood",
            "respiratory",
            "urinary",
            "digestive",
            "genital",
            "cutaneous",
            "sensory",
            "deep",
        },
    },
    "diseaseCoverage": {
        "status": {
            "validatedForPAT001",
            "documentary",
            "pendingValidation",
        },
    },
}
MANIFESTATION_ENUM_VALUES = {
    "category": {
        "observableSign",
        "reportedSymptom",
        "measurement",
    },
    "valueType": {
        "boolean",
        "number",
        "text",
    },
}
MANIFESTATION_VALUE_TYPES = {
    "boolean": bool,
    "number": (int, float),
    "text": str,
}
ADDITIONAL_ENTITY_SCHEMAS = {
    "data/encyclopedia/catalog.json": {
        "diseases": (
            {
                **text_fields(
                    "name description organsAndSystems transmission "
                    "contamination incubation geographicDistribution "
                    "riskFactors treatmentPrinciples prevention complications"
                ),
                "synonyms": list,
                "sourceIds": list,
            },
            {},
        ),
        "species": (
            {
                "scientificName": str,
                "commonNames": list,
                "sourceIds": list,
            },
            {},
        ),
        "exams": (
            text_fields("name category objective"),
            {},
        ),
        "sources": (
            text_fields("organization title url"),
            text_fields("accessedOn"),
        ),
    },
    "data/references/catalog.json": {
        "analyses": (
            {
                **text_fields(
                    "name chapterId resultKind resultSource "
                    "repeatPolicy objective"
                ),
                "costHours": (int, float),
            },
            text_fields("documentaryExamId unit"),
        ),
    },
    "data/patients/PAT001/case.json": {
        "hints": (
            {
                **text_fields(
                    "chapterId activity text difficulty trigger"
                ),
                "costHours": (int, float),
            },
            {},
        ),
    },
}
PROFILE_FIELDS = {
    **text_fields(
        "firstName lastName sex occupation familySituation housing "
        "habits difficulty presentation admissionReason medicalHistory "
        "knownChronicCondition regularTreatment consciousness"
    ),
    "ageYears": int,
}
LABEL_KEYS = {
    "reagentResults": ("0", "1"),
    "treatmentLevels": ("0", "1", "2", "3"),
    "resultStatuses": (
        "contributory", "nonContributory", "uninterpretable"
    ),
    "verdicts": ("success", "failure"),
    "specialOutcomes": ("fictionalDeath", "complications"),
}
LOT1_ENUM_VALUES = {
    "data/encyclopedia/catalog.json": {
        "exams": {
            "category": {
                "imaging", "microbiology", "clinical", "biochemistry",
                "immunology", "biology", "endoscopy",
            },
        },
    },
    "data/references/catalog.json": {
        "analyses": {
            "chapterId": {"C5", "C6", "C7"},
            "resultKind": {
                "number", "observation", "qualitative",
                "binaryProfile", "treatmentLevels",
            },
            "resultSource": {
                "patient", "patientAndActualSpecies",
                "effectiveVariant", "declaredVariant",
            },
            "repeatPolicy": {
                "oncePerSampleType", "oncePerGame",
            },
        },
    },
    "data/patients/PAT001/case.json": {
        "hints": {
            "chapterId": {f"C{number}" for number in range(1, 9)},
            "activity": {
                "hypotheses", "home", "sampling",
                "speciesIdentification", "variantIdentification",
                "treatmentChoice",
            },
            "difficulty": {"intermediate"},
            "trigger": {"onRequest"},
        },
    },
}
RELATION_DOCUMENTS = {
    "encyclopedia": "data/encyclopedia/catalog.json",
    "references": "data/references/catalog.json",
    "simulation": "data/references/simulation.json",
    "internal": "data/patients/PAT001/internal.json",
}
RELATION_REFERENCE_TARGETS = {
    "diseaseId": ("encyclopedia", "diseases"),
    "speciesId": ("encyclopedia", "species"),
    "manifestationId": ("encyclopedia", "manifestations"),
    "examId": ("encyclopedia", "exams"),
    "sampleTypeId": ("references", "sampleTypes"),
    "analysisId": ("references", "analyses"),
    "variantId": ("simulation", "variants"),
    "reagentId": ("references", "reagents"),
    "treatmentId": ("references", "treatments"),
}
RELATION_SCHEMAS = {
    ("encyclopedia", "diseaseSpecies"): {
        "fields": {
            **text_fields("diseaseId speciesId role"),
            "sourceIds": list,
        },
        "key": ("diseaseId", "speciesId"),
    },
    ("encyclopedia", "diseaseManifestations"): {
        "fields": {
            **text_fields("diseaseId manifestationId frequency"),
            "sourceIds": list,
        },
        "key": ("diseaseId", "manifestationId"),
        "allowed": {
            "frequency": {
                "unspecified", "frequent", "infrequent", "rare",
            },
        },
    },
    ("encyclopedia", "diseaseExams"): {
        "fields": {
            **text_fields("diseaseId examId role"),
            "sourceIds": list,
        },
        "key": ("diseaseId", "examId"),
    },
    ("references", "diseaseSampleTypes"): {
        "fields": text_fields("diseaseId sampleTypeId relevance"),
        "key": ("diseaseId", "sampleTypeId"),
        "allowed": {
            "relevance": {"primary", "complementary"},
        },
    },
    ("references", "analysisSampleTypes"): {
        "fields": text_fields(
            "analysisId sampleTypeId interpretability"
        ),
        "key": ("analysisId", "sampleTypeId"),
        "allowed": {
            "interpretability": {"contextDependent"},
        },
    },
    ("simulation", "variantSignatures"): {
        "fields": {
            **text_fields("variantId reagentId"),
            "value": int,
        },
        "key": ("variantId", "reagentId"),
        "allowed": {"value": {0, 1}},
    },
    ("simulation", "variantTreatments"): {
        "fields": {
            **text_fields("variantId treatmentId"),
            "level": int,
        },
        "key": ("variantId", "treatmentId"),
        "allowed": {"level": {0, 1, 2, 3}},
    },
    ("simulation", "outcomeLevels"): {
        "fields": {
            **text_fields("zone outcome label"),
            "level": int,
        },
        "key": ("level", "zone"),
        "allowed": {
            "level": {0, 1, 2, 3},
            "zone": {"normal", "critical"},
            "outcome": {
                "deterioration", "stable", "improvement",
                "limitedImprovement", "recovery",
            },
        },
    },
    ("internal", "c5Results"): {
        "fields": text_fields(
            "analysisId sampleTypeId resultKind content status"
        ),
        "optional": {
            "value": (int, float),
            "unit": str,
        },
        "key": ("analysisId", "sampleTypeId"),
        "allowed": {
            "resultKind": {"number", "text", "qualitative"},
            "status": {
                "contributory", "nonContributory", "uninterpretable",
            },
        },
    },
}
PATIENT_ENTITY_SCHEMAS = {
    "data/patients/PAT001/case.json": {
        "interview": (
            text_fields("question answer"), {}
        ),
        "clues": (
            text_fields("room title category content"), {}
        ),
        "incompatibilities": (
            {"known": bool, "dossierText": str}, {}
        ),
    },
    "data/patients/PAT001/internal.json": {
        "hypotheses": (
            {"acceptableInC1": bool}, {}
        ),
        "clueAnnotations": (
            {"relevance": str},
            {"associatedDiseaseId": str},
        ),
        "sampleTypes": (
            {"selectable": bool, "relevance": str}, {}
        ),
        "testableTreatments": (
            {"testableInC7": bool}, {}
        ),
        "speciesAssociations": (
            {"chapterId": str}, {}
        ),
    },
}
PATIENT_ENUM_VALUES = {
    "clues": {
        "category": {"document", "testimony", "object"},
    },
    "clueAnnotations": {
        "relevance": {
            "decisive", "complementary", "distractor",
        },
    },
    "sampleTypes": {
        "relevance": {
            "primary", "complementary", "nonContributory",
        },
    },
    "speciesAssociations": {
        "chapterId": {"C5"},
    },
}
EXPECTED_VERDICT_INPUTS = {
    "T01": ("BAC01", "Spneu-S03", "TRT006", 54),
    "T02": ("BAC01", "Spneu-S03", "TRT006", 71),
    "T03": ("BAC01", "Spneu-S03", "TRT006", 72),
    "T04": ("BAC01", "Spneu-S03", "TRT006", 83),
    "T05": ("BAC01", "Spneu-S03", "TRT006", 84),
    "T06": ("BAC01", "Spneu-S03", "TRT001", 54),
    "T07": ("BAC01", "Spneu-S03", "TRT001", 84),
    "T08": ("BAC01", "Spneu-S03", "TRT004", 54),
    "T09": ("BAC01", "Spneu-S03", "TRT002", 72),
    "T10": ("BAC01", "Spneu-S03", "TRT005", 54),
    "T11": ("BAC01", "Spneu-S03", "TRT005", 72),
    "T12": ("BAC01", "Spneu-S03", "TRT003", 54),
    "T13": ("BAC02", "Hinf-S01", "TRT006", 54),
    "T14": ("BAC01", "Spneu-S01", "TRT006", 54),
    "T15": ("BAC04", "Mpneu-S01", "TRT001", 72),
    "T16": ("BAC01", "Spneu-S03", "TRT002", 54),
    "T17": ("BAC01", "Spneu-S03", "TRT004", 72),
}


def validate_verdict_tests(documents, errors):
    path = "tests/fixtures/PAT001/verdicts.json"
    tests = documents[path]["tests"]
    case = documents["data/patients/PAT001/case.json"]
    internal = documents["data/patients/PAT001/internal.json"]
    simulation = documents["data/references/simulation.json"]
    references = documents["data/references/catalog.json"]
    species = documents[
        "data/encyclopedia/catalog.json"
    ]["species"]

    truth = internal["parameters"]["truth"]
    budget = internal["parameters"]["timeBudget"]
    real_species = simulation[
        "variants"
    ][truth["variantId"]]["speciesId"]

    levels = {
        (row["variantId"], row["treatmentId"]): row["level"]
        for row in simulation["variantTreatments"]
    }
    outcomes = {
        (row["level"], row["zone"]): row["outcome"]
        for row in simulation["outcomeLevels"]
    }

    passed = 0

    for identifier, test in tests.items():
        inputs = test["input"]
        location = f"{path} /tests/{identifier}"

        actual_input = tuple(
            inputs[name]
            for name in (
                "declaredSpeciesId",
                "declaredVariantId",
                "treatmentId",
                "consumedHours",
            )
        )

        if actual_input != EXPECTED_VERDICT_INPUTS.get(identifier):
            errors.append(
                f"{location}/input : "
                "scénario différent du test source de PAT001 v6."
            )

        before = len(errors)

        for field, catalog in (
            ("declaredSpeciesId", species),
            ("declaredVariantId", simulation["variants"]),
            ("treatmentId", references["treatments"]),
        ):
            validate_reference_exists(
                inputs[field],
                catalog,
                f"{location}/input/{field}",
                errors,
            )

        if len(errors) != before:
            continue

        declared_variant = simulation[
            "variants"
        ][inputs["declaredVariantId"]]

        if declared_variant["speciesId"] != inputs["declaredSpeciesId"]:
            errors.append(
                f"{location}/input/declaredVariantId : "
                "variante étrangère à l’espèce déclarée."
            )
            continue

        consumed = inputs["consumedHours"]

        zone = (
            "fatal" if consumed >= budget["fatalConsumedHours"]
            else "critical"
            if consumed >= budget["criticalConsumedHours"]
            else "normal"
        )

        incompatible = case["incompatibilities"].get(
            inputs["treatmentId"], {}
        ).get("known", False)

        level = levels[
            truth["variantId"],
            inputs["treatmentId"],
        ]

        outcome = (
            "fictionalDeath" if zone == "fatal"
            else "complications" if incompatible
            else outcomes[level, zone]
        )

        success = (
            inputs["declaredSpeciesId"] == real_species
            and inputs["declaredVariantId"] == truth["variantId"]
            and level == 3
            and not incompatible
            and zone != "fatal"
        )

        actual = {
            "zone": zone,
            "outcome": outcome,
            "verdict": "success" if success else "failure",
            "nuanced": success and zone == "critical",
        }

        matches = True

        for field, value in actual.items():
            if test["expected"][field] != value:
                errors.append(
                    f"{location}/expected/{field} : "
                    f"résultat recalculé : {value!r}."
                )
                matches = False

        if matches:
            passed += 1

    return passed


def collect_test_warnings(documents, warnings):
    path = "tests/fixtures/PAT001/paths.json"
    test = documents[path]["tests"].get("P20", {})
    rationale = test.get("rationale", "")

    if "profils S1 manquent" in rationale:
        warnings.append(
            f"{path} /tests/P20/rationale : "
            "mention historique ; les profils S1 sont désormais présents. "
            "Parcours non exécuté dans le jeu."
        )


def reject_duplicate_keys(pairs):
    result = {}

    for key, value in pairs:
        if key in result:
            raise ValueError(f"Clé JSON dupliquée : {key!r}")

        result[key] = value

    return result


def reject_invalid_constant(value):
    raise ValueError(f"Constante JSON interdite : {value}")


def parse_finite_float(value):
    number = float(value)

    if not isfinite(number):
        raise ValueError(f"Nombre JSON non fini : {value}")

    return number


def load_json(path):
    content = path.read_text(encoding="utf-8")

    document = json.loads(
        content,
        object_pairs_hook=reject_duplicate_keys,
        parse_constant=reject_invalid_constant,
        parse_float=parse_finite_float,
    )

    if not isinstance(document, dict):
        raise ValueError(
            "La racine du document doit être un objet JSON."
        )

    return document


def validate_source_files(source_files, relative_path, errors):
    location = f"{relative_path} /metadata/sourceFiles"
    expected_name = DOCUMENT_SOURCES[relative_path]
    expected_hash = EXPECTED_SOURCE_HASHES[expected_name]

    if len(source_files) != 1:
        errors.append(
            f"{location} : exactement une source attendue "
            "pour le format actuel."
        )

    for index, source in enumerate(source_files):
        source_location = f"{location}/{index}"

        if not isinstance(source, dict):
            errors.append(
                f"{source_location} : objet source attendu."
            )
            continue

        if source.get("name") != expected_name:
            errors.append(
                f"{source_location}/name : "
                f"source attendue {expected_name!r}."
            )

        if source.get("sha256") != expected_hash:
            errors.append(
                f"{source_location}/sha256 : empreinte différente "
                "de la référence validée."
            )


def validate_metadata(document, relative_path, errors):
    location = f"{relative_path} /metadata"
    metadata = document.get("metadata")

    if not isinstance(metadata, dict):
        errors.append(
            f"{location} : objet obligatoire absent ou invalide."
        )
        return

    if metadata.get("schemaVersion") != "1.0":
        errors.append(
            f"{location}/schemaVersion : version attendue '1.0'."
        )

    source_files = metadata.get("sourceFiles")

    if not isinstance(source_files, list) or not source_files:
        errors.append(
            f"{location}/sourceFiles : liste non vide obligatoire."
        )
    else:
        validate_source_files(
            source_files,
            relative_path,
            errors,
        )

    if "/PAT001/" in relative_path:
        if metadata.get("patientId") != "PAT001":
            errors.append(
                f"{location}/patientId : identifiant attendu 'PAT001'."
            )

        patient_version = metadata.get("patientVersion")

        if type(patient_version) is not int or patient_version != 6:
            errors.append(
                f"{location}/patientVersion : entier attendu 6."
            )


def validate_document_structure(document, relative_path, errors):
    expected = DOCUMENT_COLLECTION_TYPES[relative_path]

    for collection_name, expected_type in expected.items():
        location = f"{relative_path} /{collection_name}"

        if collection_name not in document:
            errors.append(
                f"{location} : collection obligatoire absente."
            )
            continue

        if not isinstance(document[collection_name], expected_type):
            expected_label = (
                "objet" if expected_type is dict else "liste"
            )

            errors.append(
                f"{location} : {expected_label} attendu."
            )

    allowed_fields = set(expected) | {"metadata"}
    unexpected_fields = set(document) - allowed_fields

    for field_name in sorted(unexpected_fields):
        errors.append(
            f"{relative_path} /{field_name} : propriété inattendue."
        )


def validate_collection_counts(document, relative_path, errors):
    expected_counts = DOCUMENT_COLLECTION_COUNTS[relative_path]
    expected_types = DOCUMENT_COLLECTION_TYPES[relative_path]

    for collection_name, expected_count in expected_counts.items():
        collection = document.get(collection_name)
        expected_type = expected_types[collection_name]

        if not isinstance(collection, expected_type):
            continue

        actual_count = len(collection)

        if actual_count != expected_count:
            errors.append(
                f"{relative_path} /{collection_name} : "
                f"{expected_count} éléments attendus, "
                f"{actual_count} trouvés."
            )


def validate_collection_identifiers(document, relative_path, errors):
    patterns = DOCUMENT_IDENTIFIER_PATTERNS[relative_path]

    for collection_name, pattern in patterns.items():
        collection = document.get(collection_name)

        if not isinstance(collection, dict):
            continue

        for identifier, item in collection.items():
            location = (
                f"{relative_path} /{collection_name}/{identifier}"
            )

            if re.fullmatch(pattern, identifier) is None:
                errors.append(
                    f"{location} : format d’identifiant invalide."
                )

            if not isinstance(item, dict):
                errors.append(
                    f"{location} : objet attendu pour cette entrée."
                )


def validate_object_fields(item, required_fields, optional_fields, location, errors):
    if not isinstance(item, dict):
        errors.append(f"{location} : objet attendu.")
        return

    expected_fields = {
        **required_fields,
        **optional_fields,
    }

    for field_name in sorted(set(required_fields) - set(item)):
        errors.append(
            f"{location}/{field_name} : propriété obligatoire absente."
        )

    for field_name in sorted(set(item) - set(expected_fields)):
        errors.append(
            f"{location}/{field_name} : propriété inattendue."
        )

    for field_name, expected_type in expected_fields.items():
        if field_name not in item:
            continue

        value = item[field_name]
        allowed_types = (
            expected_type
            if isinstance(expected_type, tuple)
            else (expected_type,)
        )

        if type(value) not in allowed_types:
            expected_names = ", ".join(
                allowed_type.__name__
                for allowed_type in allowed_types
            )

            errors.append(
                f"{location}/{field_name} : "
                f"type attendu : {expected_names}."
            )

        elif isinstance(value, str) and not value.strip():
            errors.append(
                f"{location}/{field_name} : texte non vide attendu."
            )


def validate_reference_entity_fields(document, relative_path, errors):
    if relative_path != "data/references/catalog.json":
        return

    for collection_name, fields in REFERENCE_ENTITY_FIELDS.items():
        collection = document.get(collection_name)

        if not isinstance(collection, dict):
            continue

        for identifier, item in collection.items():
            if not isinstance(item, dict):
                continue

            location = (
                f"{relative_path} /{collection_name}/{identifier}"
            )

            validate_object_fields(
                item,
                fields,
                {},
                location,
                errors,
            )


def validate_reference_values(document, relative_path, errors):
    if relative_path != "data/references/catalog.json":
        return

    for collection_name in REFERENCE_ENTITY_FIELDS:
        collection = document.get(collection_name)

        if not isinstance(collection, dict):
            continue

        enum_fields = REFERENCE_ENUM_VALUES.get(
            collection_name, {}
        )

        for identifier, item in collection.items():
            if not isinstance(item, dict):
                continue

            location = (
                f"{relative_path} /{collection_name}/{identifier}"
            )

            for field_name, allowed_values in enum_fields.items():
                value = item.get(field_name)

                if not isinstance(value, str) or not value.strip():
                    continue

                if value not in allowed_values:
                    errors.append(
                        f"{location}/{field_name} : "
                        f"valeur non reconnue : {value!r}."
                    )

            if collection_name in (
                "reagents",
                "treatmentGroups",
                "treatments",
            ):
                if item.get("fictional") is False:
                    errors.append(
                        f"{location}/fictional : "
                        "la valeur True est obligatoire."
                    )


def validate_reference_exists(reference, catalog, location, errors):
    if not isinstance(reference, str) or not reference.strip():
        return

    if not isinstance(catalog, dict):
        return

    if reference not in catalog:
        errors.append(
            f"{location} : référence inconnue : {reference!r}."
        )


def validate_treatment_group_references(document, relative_path, errors):
    if relative_path != "data/references/catalog.json":
        return

    treatments = document.get("treatments")
    groups = document.get("treatmentGroups")

    if not isinstance(treatments, dict):
        return

    for treatment_id, treatment in treatments.items():
        if not isinstance(treatment, dict):
            continue

        location = (
            f"{relative_path} /treatments/{treatment_id}/groupId"
        )

        validate_reference_exists(
            treatment.get("groupId"),
            groups,
            location,
            errors,
        )


def validate_cross_document_keys(documents, errors):
    rules = (
        (
            "data/references/catalog.json",
            "diseaseCoverage",
            "data/encyclopedia/catalog.json",
            "diseases",
        ),
        (
            "data/references/catalog.json",
            "speciesDescriptions",
            "data/encyclopedia/catalog.json",
            "species",
        ),        (
            "data/references/simulation.json",
            "speciesSubstitutions",
            "data/encyclopedia/catalog.json",
            "species",
        ),
        (
            "data/patients/PAT001/case.json",
            "incompatibilities",
            "data/references/catalog.json",
            "treatments",
        ),
        (
            "data/patients/PAT001/internal.json",
            "hypotheses",
            "data/encyclopedia/catalog.json",
            "diseases",
        ),
        (
            "data/patients/PAT001/internal.json",
            "clueAnnotations",
            "data/patients/PAT001/case.json",
            "clues",
        ),
        (
            "data/patients/PAT001/internal.json",
            "sampleTypes",
            "data/references/catalog.json",
            "sampleTypes",
        ),
        (
            "data/patients/PAT001/internal.json",
            "testableTreatments",
            "data/references/catalog.json",
            "treatments",
        ),
        (
            "data/patients/PAT001/internal.json",
            "speciesAssociations",
            "data/encyclopedia/catalog.json",
            "species",
        ),
    )

    for source_path, source_name, target_path, target_name in rules:
        source_document = documents.get(source_path, {})
        target_document = documents.get(target_path, {})

        source_collection = source_document.get(source_name)
        target_collection = target_document.get(target_name)

        if not isinstance(source_collection, dict):
            continue

        for identifier in source_collection:
            location = (
                f"{source_path} /{source_name}/{identifier}"
            )

            validate_reference_exists(
                identifier,
                target_collection,
                location,
                errors,
            )


def validate_manifestation_references(documents, errors):
    encyclopedia_path = "data/encyclopedia/catalog.json"
    references_path = "data/references/catalog.json"
    patient_path = "data/patients/PAT001/case.json"

    documentary = documents.get(
        encyclopedia_path, {}
    ).get("manifestations")

    complementary = documents.get(
        references_path, {}
    ).get("manifestations")

    observed = documents.get(
        patient_path, {}
    ).get("manifestations")

    if not isinstance(documentary, dict):
        return

    if not isinstance(complementary, dict):
        return

    duplicates = set(documentary) & set(complementary)

    for identifier in sorted(duplicates):
        errors.append(
            f"{references_path} /manifestations/{identifier} : "
            "identifiant déjà défini dans l’encyclopédie."
        )

    if duplicates:
        return

    catalog = {
        **documentary,
        **complementary,
    }

    if not isinstance(observed, dict):
        return

    for identifier in observed:
        validate_reference_exists(
            identifier,
            catalog,
            f"{patient_path} /manifestations/{identifier}",
            errors,
        )


def validate_manifestation_fields(document, relative_path, errors):
    if relative_path not in (
        "data/encyclopedia/catalog.json",
        "data/references/catalog.json",
    ):
        return

    manifestations = document.get("manifestations")

    if not isinstance(manifestations, dict):
        return

    required_fields = {
        "name": str,
        "category": str,
        "valueType": str,
    }

    optional_fields = {
        "description": str,
        "unit": str,
    }

    for identifier, item in manifestations.items():
        if not isinstance(item, dict):
            continue

        location = f"{relative_path} /manifestations/{identifier}"

        validate_object_fields(
            item,
            required_fields,
            optional_fields,
            location,
            errors,
        )

        for field_name, allowed_values in MANIFESTATION_ENUM_VALUES.items():
            value = item.get(field_name)

            if isinstance(value, str) and value.strip():
                if value not in allowed_values:
                    errors.append(
                        f"{location}/{field_name} : "
                        f"valeur non reconnue : {value!r}."
                    )

        value_type = item.get("valueType")

        if value_type == "number" and "unit" not in item:
            errors.append(
                f"{location}/unit : unité obligatoire "
                "pour les mesures du corpus actuel."
            )

        if value_type in ("boolean", "text") and "unit" in item:
            errors.append(
                f"{location}/unit : unité inattendue "
                "pour une manifestation booléenne ou textuelle."
            )


def validate_patient_manifestation_values(documents, errors):
    documentary = documents[
        "data/encyclopedia/catalog.json"
    ]["manifestations"]

    complementary = documents[
        "data/references/catalog.json"
    ]["manifestations"]

    if set(documentary) & set(complementary):
        return

    catalog = {
        **documentary,
        **complementary,
    }

    patient_path = "data/patients/PAT001/case.json"
    observations = documents[patient_path]["manifestations"]

    for identifier, observation in observations.items():
        if not isinstance(observation, dict):
            continue

        definition = catalog.get(identifier)

        if not isinstance(definition, dict):
            continue

        value_type = definition.get("valueType")

        if not isinstance(value_type, str):
            continue

        if value_type not in MANIFESTATION_VALUE_TYPES:
            continue

        location = f"{patient_path} /manifestations/{identifier}"

        validate_object_fields(
            observation,
            {
                "value": MANIFESTATION_VALUE_TYPES[value_type],
                "obtainedBy": str,
                "detail": str,
            },
            {},
            location,
            errors,
        )

        method = observation.get("obtainedBy")

        if isinstance(method, str) and method.strip():
            if method not in ("read", "observe", "interview", "measure"):
                errors.append(
                    f"{location}/obtainedBy : "
                    f"mode d’obtention inconnu : {method!r}."
                )

        value = observation.get("value")

        if type(value) is float and not isfinite(value):
            errors.append(
                f"{location}/value : nombre fini attendu."
            )


def validate_string_list(value, location, errors):
    if not isinstance(value, list):
        return

    seen = set()

    for index, text in enumerate(value):
        item_location = f"{location}/{index}"

        if not isinstance(text, str) or not text.strip():
            errors.append(
                f"{item_location} : texte non vide attendu."
            )
            continue

        if text in seen:
            errors.append(
                f"{item_location} : valeur dupliquée : {text!r}."
            )

        seen.add(text)


def validate_additional_entity_fields(document, relative_path, errors):
    schemas = ADDITIONAL_ENTITY_SCHEMAS.get(relative_path, {})

    for collection_name, schema in schemas.items():
        required_fields, optional_fields = schema
        collection = document.get(collection_name)

        if not isinstance(collection, dict):
            continue

        for identifier, item in collection.items():
            if not isinstance(item, dict):
                continue

            location = (
                f"{relative_path} /{collection_name}/{identifier}"
            )

            validate_object_fields(
                item,
                required_fields,
                optional_fields,
                location,
                errors,
            )

            for field_name, expected_type in required_fields.items():
                if expected_type is list:
                    validate_string_list(
                        item.get(field_name),
                        f"{location}/{field_name}",
                        errors,
                    )


def validate_profile_and_label_fields(document, relative_path, errors):
    if relative_path == "data/patients/PAT001/case.json":
        validate_object_fields(
            document.get("profile"),
            PROFILE_FIELDS,
            {},
            f"{relative_path} /profile",
            errors,
        )

    if relative_path == "data/references/catalog.json":
        labels = document.get("labels")

        if not isinstance(labels, dict):
            return

        validate_object_fields(
            labels,
            {name: dict for name in LABEL_KEYS},
            {},
            f"{relative_path} /labels",
            errors,
        )

        for group_name, codes in LABEL_KEYS.items():
            group = labels.get(group_name)

            if not isinstance(group, dict):
                continue

            validate_object_fields(
                group,
                {code: str for code in codes},
                {},
                f"{relative_path} /labels/{group_name}",
                errors,
            )


def validate_enum_fields(item, enum_fields, location, errors):
    if not isinstance(item, dict):
        return

    for field_name, allowed_values in enum_fields.items():
        value = item.get(field_name)

        if not isinstance(value, str) or not value.strip():
            continue

        if value not in allowed_values:
            errors.append(
                f"{location}/{field_name} : "
                f"valeur non reconnue : {value!r}."
            )


def validate_nonnegative_number(value, location, errors):
    if type(value) not in (int, float):
        return

    if (
        (type(value) is float and not isfinite(value))
        or value < 0
    ):
        errors.append(
            f"{location} : nombre fini positif ou nul attendu."
        )


def validate_lot1_values(document, relative_path, errors):
    enum_rules = LOT1_ENUM_VALUES.get(relative_path, {})

    for collection_name in ADDITIONAL_ENTITY_SCHEMAS.get(
        relative_path, {}
    ):
        collection = document.get(collection_name)

        if not isinstance(collection, dict):
            continue

        for identifier, item in collection.items():
            if not isinstance(item, dict):
                continue

            location = (
                f"{relative_path} /{collection_name}/{identifier}"
            )

            validate_enum_fields(
                item,
                enum_rules.get(collection_name, {}),
                location,
                errors,
            )

            if "costHours" in item:
                validate_nonnegative_number(
                    item["costHours"],
                    f"{location}/costHours",
                    errors,
                )

            if collection_name == "analyses":
                kind = item.get("resultKind")

                if kind == "number" and "unit" not in item:
                    errors.append(
                        f"{location}/unit : unité obligatoire "
                        "pour les analyses numériques du corpus."
                    )

                if kind in (
                    "observation", "qualitative",
                    "binaryProfile", "treatmentLevels",
                ) and "unit" in item:
                    errors.append(
                        f"{location}/unit : unité inattendue "
                        "pour ce type de résultat."
                    )

    if relative_path == "data/patients/PAT001/case.json":
        profile = document.get("profile")

        validate_enum_fields(
            profile,
            {"difficulty": {"intermediate"}},
            f"{relative_path} /profile",
            errors,
        )

        if isinstance(profile, dict):
            validate_nonnegative_number(
                profile.get("ageYears"),
                f"{relative_path} /profile/ageYears",
                errors,
            )


def validate_source_ids(value, sources, location, errors):
    validate_string_list(value, location, errors)

    if not isinstance(value, list):
        return

    if not value:
        errors.append(
            f"{location} : au moins une source attendue."
        )

    for index, source_id in enumerate(value):
        validate_reference_exists(
            source_id,
            sources,
            f"{location}/{index}",
            errors,
        )


def validate_relation_collections(documents, errors):
    sources = documents[
        RELATION_DOCUMENTS["encyclopedia"]
    ]["sources"]

    for (alias, collection_name), rule in RELATION_SCHEMAS.items():
        relative_path = RELATION_DOCUMENTS[alias]
        rows = documents[relative_path][collection_name]
        seen = set()

        for index, item in enumerate(rows):
            location = f"{relative_path} /{collection_name}/{index}"
            before = len(errors)

            validate_object_fields(
                item,
                rule["fields"],
                rule.get("optional", {}),
                location,
                errors,
            )

            if len(errors) != before:
                continue

            key = tuple(item[field] for field in rule["key"])

            if key in seen:
                errors.append(
                    f"{location} : couple dupliqué : {key!r}."
                )

            seen.add(key)

            for field, allowed in rule.get("allowed", {}).items():
                if item[field] not in allowed:
                    errors.append(
                        f"{location}/{field} : "
                        f"valeur interdite : {item[field]!r}."
                    )

            for field, target in RELATION_REFERENCE_TARGETS.items():
                if field not in item:
                    continue

                target_alias, target_name = target
                catalog = documents[
                    RELATION_DOCUMENTS[target_alias]
                ][target_name]

                validate_reference_exists(
                    item[field],
                    catalog,
                    f"{location}/{field}",
                    errors,
                )

            if "sourceIds" in item:
                validate_source_ids(
                    item["sourceIds"],
                    sources,
                    f"{location}/sourceIds",
                    errors,
                )


def validate_bibliography(documents, errors):
    relative_path = "data/encyclopedia/catalog.json"
    encyclopedia = documents[relative_path]
    sources = encyclopedia["sources"]

    for collection_name in ("diseases", "species"):
        for identifier, item in encyclopedia[collection_name].items():
            validate_source_ids(
                item["sourceIds"],
                sources,
                (
                    f"{relative_path} /{collection_name}/"
                    f"{identifier}/sourceIds"
                ),
                errors,
            )

    for identifier, source in sources.items():
        location = f"{relative_path} /sources/{identifier}"
        url = source["url"]

        try:
            parsed = urlsplit(url)

            if (
                parsed.scheme not in ("http", "https")
                or not parsed.hostname
                or any(character.isspace() for character in url)
            ):
                raise ValueError()

            # Cet accès vérifie également le format du port.
            _ = parsed.port

        except ValueError:
            errors.append(
                f"{location}/url : URL HTTP ou HTTPS invalide."
            )

        accessed_on = source.get("accessedOn")

        if isinstance(accessed_on, str):
            try:
                parsed_date = date.fromisoformat(accessed_on)

                if parsed_date.isoformat() != accessed_on:
                    raise ValueError()

            except ValueError:
                errors.append(
                    f"{location}/accessedOn : "
                    "date YYYY-MM-DD valide attendue."
                )

    reference_path = "data/references/catalog.json"

    for identifier, analysis in documents[
        reference_path
    ]["analyses"].items():
        if "documentaryExamId" in analysis:
            validate_reference_exists(
                analysis["documentaryExamId"],
                encyclopedia["exams"],
                (
                    f"{reference_path} /analyses/"
                    f"{identifier}/documentaryExamId"
                ),
                errors,
            )


def validate_simulation_fields(document, relative_path, errors):
    if relative_path != "data/references/simulation.json":
        return

    schemas = {
        "variants": {
            "speciesId": str,
            "designation": str,
            "fictional": bool,
        },
        "speciesSubstitutions": {
            "variantId": str,
        },
    }

    for collection_name, fields in schemas.items():
        collection = document.get(collection_name)

        if not isinstance(collection, dict):
            continue

        for identifier, item in collection.items():
            if not isinstance(item, dict):
                continue

            location = (
                f"{relative_path} /{collection_name}/{identifier}"
            )

            validate_object_fields(
                item, fields, {}, location, errors
            )

            if (
                collection_name == "variants"
                and item.get("fictional") is False
            ):
                errors.append(
                    f"{location}/fictional : "
                    "la valeur True est obligatoire."
                )


def validate_pair_coverage(rows, left_field, right_field,left_ids, right_ids, location, errors):
    actual = {
        (item[left_field], item[right_field])
        for item in rows
    }

    expected = {
        (left, right)
        for left in left_ids
        for right in right_ids
    }

    missing = expected - actual
    unexpected = actual - expected
    duplicates = len(rows) - len(actual)

    if missing or unexpected or duplicates:
        errors.append(
            f"{location} : couverture attendue de "
            f"{len(expected)} couples uniques ; "
            f"{len(missing)} manquants, "
            f"{len(unexpected)} inattendus, "
            f"{duplicates} doublons."
        )
        return False

    return True


def validate_simulation_rules(documents, errors):
    path = "data/references/simulation.json"
    simulation = documents[path]
    references = documents["data/references/catalog.json"]
    species = documents[
        "data/encyclopedia/catalog.json"
    ]["species"]
    variants = simulation["variants"]

    for collection, prefix in (
        ("reagents", "EXP"),
        ("treatments", "TRT"),
        ("treatmentGroups", "GRP"),
    ):
        expected = {
            f"{prefix}{number:03d}"
            for number in range(1, 7)
        }

        if set(references[collection]) != expected:
            errors.append(
                f"data/references/catalog.json /{collection} : "
                f"identifiants attendus {prefix}001 à {prefix}006."
            )

    groups = {identifier: [] for identifier in species}

    for identifier, variant in variants.items():
        species_id = variant["speciesId"]

        validate_reference_exists(
            species_id,
            species,
            f"{path} /variants/{identifier}/speciesId",
            errors,
        )

        if species_id in groups:
            groups[species_id].append(identifier)

    for species_id, identifiers in groups.items():
        if len(identifiers) != 4:
            errors.append(
                f"{path} /variants : "
                f"quatre variantes attendues pour {species_id}."
            )

        prefixes = {
            identifier.rpartition("-")[0]
            for identifier in identifiers
        }
        suffixes = {
            identifier.rpartition("-")[2]
            for identifier in identifiers
        }

        if (
            len(prefixes) != 1
            or suffixes != {"S01", "S02", "S03", "S04"}
        ):
            errors.append(
                f"{path} /variants : "
                f"nomenclature incohérente pour {species_id}."
            )

    signatures = simulation["variantSignatures"]

    complete_signatures = validate_pair_coverage(
        signatures,
        "variantId",
        "reagentId",
        variants,
        references["reagents"],
        f"{path} /variantSignatures",
        errors,
    )

    validate_pair_coverage(
        simulation["variantTreatments"],
        "variantId",
        "treatmentId",
        variants,
        references["treatments"],
        f"{path} /variantTreatments",
        errors,
    )

    if complete_signatures:
        values = {
            (item["variantId"], item["reagentId"]): item["value"]
            for item in signatures
        }
        reagent_ids = sorted(references["reagents"])

        for species_id, identifiers in groups.items():
            profiles = {
                tuple(
                    values[identifier, reagent_id]
                    for reagent_id in reagent_ids
                )
                for identifier in identifiers
            }

            if len(profiles) != len(identifiers):
                errors.append(
                    f"{path} /variantSignatures : "
                    f"signatures non distinctes pour {species_id}."
                )

    for species_id, substitution in simulation[
        "speciesSubstitutions"
    ].items():
        variant_id = substitution["variantId"]
        location = (
            f"{path} /speciesSubstitutions/"
            f"{species_id}/variantId"
        )

        validate_reference_exists(
            variant_id, variants, location, errors
        )

        variant = variants.get(variant_id)

        if (
            isinstance(variant, dict)
            and variant["speciesId"] != species_id
        ):
            errors.append(
                f"{location} : "
                "la variante appartient à une autre espèce."
            )

    expected_outcomes = {
        (0, "normal"): ("deterioration", "Dégradation"),
        (0, "critical"): ("deterioration", "Dégradation"),
        (1, "normal"): ("stable", "État stationnaire"),
        (1, "critical"): ("deterioration", "Dégradation"),
        (2, "normal"): ("improvement", "Amélioration"),
        (2, "critical"): (
            "limitedImprovement", "Amélioration limitée"
        ),
        (3, "normal"): ("recovery", "Rétablissement"),
        (3, "critical"): ("improvement", "Amélioration"),
    }

    outcomes = simulation["outcomeLevels"]

    validate_pair_coverage(
        outcomes,
        "level",
        "zone",
        range(4),
        ("normal", "critical"),
        f"{path} /outcomeLevels",
        errors,
    )

    for index, item in enumerate(outcomes):
        pair = (item["level"], item["zone"])
        actual = (item["outcome"], item["label"])

        if actual != expected_outcomes.get(pair):
            errors.append(
                f"{path} /outcomeLevels/{index} : "
                "bilan différent de la table validée."
            )


def validate_patient_fields(document, relative_path, errors):
    for collection_name, schema in PATIENT_ENTITY_SCHEMAS.get(
        relative_path, {}
    ).items():
        required, optional = schema
        collection = document.get(collection_name)

        if not isinstance(collection, dict):
            continue

        for identifier, item in collection.items():
            if not isinstance(item, dict):
                continue

            location = (
                f"{relative_path} /{collection_name}/{identifier}"
            )

            validate_object_fields(
                item, required, optional, location, errors
            )
            validate_enum_fields(
                item,
                PATIENT_ENUM_VALUES.get(collection_name, {}),
                location,
                errors,
            )

    if relative_path != "data/patients/PAT001/internal.json":
        return

    parameters = document.get("parameters")
    location = f"{relative_path} /parameters"

    validate_object_fields(
        parameters,
        {
            "truth": dict,
            "timeBudget": dict,
            "requiredHypothesisCount": int,
            "maxTreatmentsPerTest": int,
        },
        {},
        location,
        errors,
    )

    if not isinstance(parameters, dict):
        return

    for name, fields in {
        "truth": text_fields("diseaseId variantId"),
        "timeBudget": {
            "initialHours": int,
            "criticalConsumedHours": int,
            "fatalConsumedHours": int,
        },
    }.items():
        if isinstance(parameters.get(name), dict):
            validate_object_fields(
                parameters[name],
                fields,
                {},
                f"{location}/{name}",
                errors,
            )


def validate_patient_rules(documents, errors):
    case_path = "data/patients/PAT001/case.json"
    internal_path = "data/patients/PAT001/internal.json"

    case = documents[case_path]
    internal = documents[internal_path]
    encyclopedia = documents["data/encyclopedia/catalog.json"]
    references = documents["data/references/catalog.json"]
    variants = documents[
        "data/references/simulation.json"
    ]["variants"]
    parameters = internal["parameters"]

    expected_parameters = {
        ("truth", "diseaseId"): "MAL01",
        ("truth", "variantId"): "Spneu-S03",
        ("timeBudget", "initialHours"): 84,
        ("timeBudget", "criticalConsumedHours"): 72,
        ("timeBudget", "fatalConsumedHours"): 84,
        ("requiredHypothesisCount",): 3,
        ("maxTreatmentsPerTest",): 4,
    }

    for parts, expected in expected_parameters.items():
        actual = parameters

        for part in parts:
            actual = actual[part]

        if actual != expected:
            errors.append(
                f"{internal_path} /parameters/{'/'.join(parts)} : "
                f"valeur attendue pour PAT001 v6 : {expected!r}."
            )

    truth = parameters["truth"]

    validate_reference_exists(
        truth["diseaseId"],
        encyclopedia["diseases"],
        f"{internal_path} /parameters/truth/diseaseId",
        errors,
    )
    validate_reference_exists(
        truth["variantId"],
        variants,
        f"{internal_path} /parameters/truth/variantId",
        errors,
    )

    real_variant = variants.get(truth["variantId"])

    if isinstance(real_variant, dict):
        if real_variant["speciesId"] != "BAC01":
            errors.append(
                f"{internal_path} /parameters/truth/variantId : "
                "espèce réelle attendue BAC01."
            )

        associations = {
            (row["diseaseId"], row["speciesId"])
            for row in encyclopedia["diseaseSpecies"]
        }

        if (
            truth["diseaseId"],
            real_variant["speciesId"],
        ) not in associations:
            errors.append(
                f"{internal_path} /parameters/truth : "
                "maladie et espèce sans association documentaire."
            )

    expected_hypotheses = {
        "MAL01": True,
        "MAL07": True,
        "MAL05": True,
        "MAL08": False,
    }
    actual_hypotheses = {
        key: value["acceptableInC1"]
        for key, value in internal["hypotheses"].items()
    }

    if actual_hypotheses != expected_hypotheses:
        errors.append(
            f"{internal_path} /hypotheses : "
            "recevabilités différentes de PAT001 v6."
        )

    expected_sample_ids = {
        f"PRL{number:03d}" for number in range(1, 21)
    }

    if set(internal["sampleTypes"]) != expected_sample_ids:
        errors.append(
            f"{internal_path} /sampleTypes : "
            "les vingt types PRL001 à PRL020 sont attendus."
        )

    for identifier, sample in internal["sampleTypes"].items():
        expected_relevance = (
            "complementary" if identifier == "PRL001"
            else "primary" if identifier in ("PRL002", "PRL003")
            else "nonContributory"
        )

        if sample["selectable"] is not True:
            errors.append(
                f"{internal_path} /sampleTypes/{identifier}/selectable : "
                "True obligatoire."
            )

        if sample["relevance"] != expected_relevance:
            errors.append(
                f"{internal_path} /sampleTypes/{identifier}/relevance : "
                "pertinence différente de PAT001 v6."
            )

    if set(internal["testableTreatments"]) != set(
        references["treatments"]
    ):
        errors.append(
            f"{internal_path} /testableTreatments : "
            "les six traitements sont attendus."
        )

    for identifier, item in internal["testableTreatments"].items():
        if item["testableInC7"] is not True:
            errors.append(
                f"{internal_path} /testableTreatments/"
                f"{identifier}/testableInC7 : True obligatoire."
            )

    incompatibilities = {
        key: value["known"]
        for key, value in case["incompatibilities"].items()
    }

    if incompatibilities != {"TRT001": True}:
        errors.append(
            f"{case_path} /incompatibilities : "
            "seule l’incompatibilité connue TRT001 est attendue."
        )

    if set(internal["clueAnnotations"]) != set(case["clues"]):
        errors.append(
            f"{internal_path} /clueAnnotations : "
            "les douze indices doivent être couverts."
        )

    expected_counts = {
        "decisive": 2,
        "complementary": 5,
        "distractor": 5,
    }
    actual_counts = {
        relevance: sum(
            item["relevance"] == relevance
            for item in internal["clueAnnotations"].values()
        )
        for relevance in expected_counts
    }

    if actual_counts != expected_counts:
        errors.append(
            f"{internal_path} /clueAnnotations : "
            "classement des indices différent de PAT001 v6."
        )

    for identifier, annotation in internal["clueAnnotations"].items():
        if "associatedDiseaseId" in annotation:
            validate_reference_exists(
                annotation["associatedDiseaseId"],
                encyclopedia["diseases"],
                (
                    f"{internal_path} /clueAnnotations/"
                    f"{identifier}/associatedDiseaseId"
                ),
                errors,
            )

    expected_species = {
        row["speciesId"]
        for row in encyclopedia["diseaseSpecies"]
        if row["diseaseId"] == truth["diseaseId"]
    }

    if set(internal["speciesAssociations"]) != expected_species:
        errors.append(
            f"{internal_path} /speciesAssociations : "
            "associations documentaires incohérentes."
        )

    expected_hints = {
        "AID001": ("C1", "hypotheses"),
        "AID002": ("C3", "home"),
        "AID003": ("C5", "sampling"),
        "AID004": ("C5", "speciesIdentification"),
        "AID005": ("C6", "variantIdentification"),
        "AID006": ("C7", "treatmentChoice"),
    }

    if set(case["hints"]) != set(expected_hints):
        errors.append(
            f"{case_path} /hints : "
            "six aides AID001 à AID006 attendues."
        )

    for identifier, hint in case["hints"].items():
        if (
            hint["chapterId"], hint["activity"]
        ) != expected_hints.get(identifier):
            errors.append(
                f"{case_path} /hints/{identifier} : "
                "chapitre ou activité incohérent."
            )

        if hint["costHours"] != 0:
            errors.append(
                f"{case_path} /hints/{identifier}/costHours : "
                "aide gratuite attendue."
            )

    expected_documentary = {
        "MAL02", "MAL03", "MAL12", "MAL28",
        "MAL29", "MAL30", "MAL38", "MAL40",
    }
    coverage = references["diseaseCoverage"]

    documentary = {
        key for key, value in coverage.items()
        if value["status"] == "documentary"
    }
    validated = {
        key for key, value in coverage.items()
        if value["status"] == "validatedForPAT001"
    }
    missing_samples = set(coverage) - {
        row["diseaseId"]
        for row in references["diseaseSampleTypes"]
    }

    if (
        documentary != expected_documentary
        or missing_samples != expected_documentary
    ):
        errors.append(
            "data/references/catalog.json /diseaseCoverage : "
            "couverture des huit maladies documentaires incohérente."
        )

    if validated != {"MAL01"}:
        errors.append(
            "data/references/catalog.json /diseaseCoverage : "
            "seule MAL01 est validée pour PAT001."
        )


def validate_analysis_rules(documents, errors):
    path = "data/references/catalog.json"
    analyses = documents[path]["analyses"]

    fields = (
        "chapterId",
        "costHours",
        "resultKind",
        "resultSource",
        "documentaryExamId",
        "unit",
    )

    expected = {
        "ANA001": (
            "C5", 1, "number", "patient",
            "EXA14", "leucocytes/mm³",
        ),
        "ANA002": (
            "C5", 1, "observation", "patientAndActualSpecies",
            "EXA02", None,
        ),
        "ANA003": (
            "C5", 1, "number", "patient", "EXA14", "%",
        ),
        "ANA004": (
            "C5", 2, "qualitative", "patient", "EXA13", None,
        ),
        "ANA005": (
            "C5", 2, "qualitative", "patient", "EXA13", None,
        ),
        "ANA006": (
            "C5", 24, "qualitative", "patientAndActualSpecies",
            "EXA02", None,
        ),
        "ANA007": (
            "C5", 24, "qualitative", "patient", "EXA03", None,
        ),
        "ANA008": (
            "C6", 2, "binaryProfile", "effectiveVariant",
            None, None,
        ),
        "ANA009": (
            "C7", 24, "treatmentLevels", "declaredVariant",
            "EXA08", None,
        ),
    }

    if set(analyses) != set(expected):
        errors.append(
            f"{path} /analyses : "
            "neuf identifiants ANA001 à ANA009 attendus."
        )

    for identifier, values in expected.items():
        analysis = analyses.get(identifier)

        if not isinstance(analysis, dict):
            continue

        location = f"{path} /analyses/{identifier}"

        for field, expected_value in zip(fields, values):
            if analysis.get(field) != expected_value:
                errors.append(
                    f"{location}/{field} : "
                    f"valeur attendue : {expected_value!r}."
                )

        expected_policy = (
            "oncePerSampleType"
            if values[0] == "C5"
            else "oncePerGame"
        )

        if analysis["repeatPolicy"] != expected_policy:
            errors.append(
                f"{location}/repeatPolicy : "
                f"valeur attendue : {expected_policy!r}."
            )


def validate_c5_rules(documents, errors):
    path = "data/patients/PAT001/internal.json"
    results = documents[path]["c5Results"]
    samples = documents[
        "data/references/catalog.json"
    ]["sampleTypes"]

    default_statuses = {
        "ANA001": "uninterpretable",
        "ANA002": "nonContributory",
        "ANA003": "uninterpretable",
        "ANA004": "uninterpretable",
        "ANA005": "uninterpretable",
        "ANA006": "nonContributory",
        "ANA007": "uninterpretable",
    }

    if not validate_pair_coverage(
        results,
        "analysisId",
        "sampleTypeId",
        default_statuses,
        samples,
        f"{path} /c5Results",
        errors,
    ):
        return

    special_results = {
        ("ANA001", "PRL001"): (
            "number", "contributory", 14800, "leucocytes/mm³",
        ),
        ("ANA002", "PRL002"): (
            "text", "contributory", None, None,
        ),
        ("ANA003", "PRL001"): (
            "number", "nonContributory", 44, "%",
        ),
        ("ANA004", "PRL003"): (
            "qualitative", "contributory", None, None,
        ),
        ("ANA005", "PRL003"): (
            "qualitative", "contributory", None, None,
        ),
        ("ANA006", "PRL001"): (
            "text", "uninterpretable", None, None,
        ),
        ("ANA006", "PRL002"): (
            "qualitative", "contributory", None, None,
        ),
        ("ANA007", "PRL001"): (
            "qualitative", "nonContributory", None, None,
        ),
    }

    fields = ("resultKind", "status", "value", "unit")

    for index, result in enumerate(results):
        pair = (
            result["analysisId"],
            result["sampleTypeId"],
        )

        expected = special_results.get(
            pair,
            (
                "text",
                default_statuses[result["analysisId"]],
                None,
                None,
            ),
        )

        location = f"{path} /c5Results/{index}"

        for field, expected_value in zip(fields, expected):
            if expected_value is None:
                if field in result:
                    errors.append(
                        f"{location}/{field} : "
                        "propriété inattendue pour ce résultat."
                    )

            elif result.get(field) != expected_value:
                errors.append(
                    f"{location}/{field} : "
                    "valeur attendue pour PAT001 v6 : "
                    f"{expected_value!r}."
                )

    expected_counts = {
        "contributory": 5,
        "nonContributory": 39,
        "uninterpretable": 96,
    }

    actual_counts = {
        status: sum(
            item["status"] == status
            for item in results
        )
        for status in expected_counts
    }

    if actual_counts != expected_counts:
        errors.append(
            f"{path} /c5Results : "
            "répartition attendue 5 / 39 / 96."
        )


def validate_metadata_fields(document, relative_path, errors):
    metadata = document.get("metadata")

    if not isinstance(metadata, dict):
        return

    required = {
        "schemaVersion": str,
        "sourceFiles": list,
    }

    if "/PAT001/" in relative_path:
        required.update({
            "patientId": str,
            "patientVersion": int,
        })

    location = f"{relative_path} /metadata"

    validate_object_fields(
        metadata, required, {}, location, errors
    )

    sources = metadata.get("sourceFiles")

    if isinstance(sources, list):
        for index, source in enumerate(sources):
            if isinstance(source, dict):
                validate_object_fields(
                    source,
                    {"name": str, "sha256": str},
                    {},
                    f"{location}/sourceFiles/{index}",
                    errors,
                )


def validate_test_fields(document, relative_path, errors):
    if relative_path not in (
        "tests/fixtures/PAT001/verdicts.json",
        "tests/fixtures/PAT001/paths.json",
    ):
        return

    tests = document.get("tests")

    if not isinstance(tests, dict):
        return

    for identifier, test in tests.items():
        if not isinstance(test, dict):
            continue

        location = f"{relative_path} /tests/{identifier}"

        if relative_path.endswith("/paths.json"):
            validate_object_fields(
                test,
                text_fields(
                    "chapterId actionText expectedText rationale"
                ),
                {},
                location,
                errors,
            )
            validate_enum_fields(
                test,
                {"chapterId": {f"C{i}" for i in range(1, 9)}},
                location,
                errors,
            )
            continue

        validate_object_fields(
            test,
            {"input": dict, "expected": dict},
            {},
            location,
            errors,
        )

        inputs = test.get("input")

        if isinstance(inputs, dict):
            validate_object_fields(
                inputs,
                {
                    **text_fields(
                        "declaredSpeciesId declaredVariantId treatmentId"
                    ),
                    "consumedHours": (int, float),
                },
                {},
                f"{location}/input",
                errors,
            )
            validate_nonnegative_number(
                inputs.get("consumedHours"),
                f"{location}/input/consumedHours",
                errors,
            )

        expected = test.get("expected")

        if isinstance(expected, dict):
            validate_object_fields(
                expected,
                {
                    **text_fields("zone outcome verdict"),
                    "nuanced": bool,
                },
                {},
                f"{location}/expected",
                errors,
            )
            validate_enum_fields(
                expected,
                {
                    "zone": {"normal", "critical", "fatal"},
                    "outcome": {
                        "deterioration", "stable", "improvement",
                        "limitedImprovement", "recovery",
                        "fictionalDeath", "complications",
                    },
                    "verdict": {"success", "failure"},
                },
                f"{location}/expected",
                errors,
            )


def validate_corpus_identifiers(documents, errors):
    ranges = {
        "data/encyclopedia/catalog.json": {
            "diseases": ("MAL", 1, 40, 2),
            "species": ("BAC", 1, 48, 2),
            "manifestations": ("SYM", 1, 88, 2),
            "exams": ("EXA", 1, 26, 2),
            "sources": ("SRC", 1, 66, 2),
        },
        "data/references/catalog.json": {
            "sampleTypes": ("PRL", 1, 20, 3),
            "analyses": ("ANA", 1, 9, 3),
            "manifestations": ("SYM", 89, 98, 2),
        },
        "data/patients/PAT001/case.json": {
            "interview": ("INT", 1, 5, 3),
            "clues": ("IND", 1, 12, 3),
            "hints": ("AID", 1, 6, 3),
        },
        "tests/fixtures/PAT001/verdicts.json": {
            "tests": ("T", 1, 17, 2),
        },
        "tests/fixtures/PAT001/paths.json": {
            "tests": ("P", 1, 20, 2),
        },
    }

    for path, collections in ranges.items():
        for collection, specification in collections.items():
            prefix, start, end, width = specification

            expected = {
                f"{prefix}{number:0{width}d}"
                for number in range(start, end + 1)
            }
            actual = set(documents[path][collection])

            if actual != expected:
                errors.append(
                    f"{path} /{collection} : "
                    "identifiants différents du corpus validé."
                )

    case_path = "data/patients/PAT001/case.json"
    expected_manifestations = (
        {f"SYM{i:02d}" for i in range(1, 7)}
        | {"SYM18", "SYM30"}
        | {f"SYM{i:02d}" for i in range(89, 99)}
    )

    if set(documents[case_path]["manifestations"]) != (
        expected_manifestations
    ):
        errors.append(
            f"{case_path} /manifestations : "
            "identifiants différents de PAT001 v6."
        )

    prefixes = (
        "Spneu Hinf Saur Mpneu Cpneu Lpneu Ctet Ecol Kpneu Pmir "
        "Mcat Spyo Bpert Cdiph Mtub Sent Lmono Vchol Sson Sflex "
        "Sdys Sboy Cjej Ccoli Cdiff Hpyl Ssap Tpal Ngon Ctrach "
        "Nmen Sagal Bburg Bafz Ypes Banth Mlep Mleprom Ssan Efaec "
        "Paer Pvulg Bmel Babort Bsuis Bcan Lint Cbot"
    ).split()

    expected_variants = {
        f"{prefix}-S{number:02d}": f"BAC{index:02d}"
        for index, prefix in enumerate(prefixes, 1)
        for number in range(1, 5)
    }

    simulation_path = "data/references/simulation.json"
    variants = documents[simulation_path]["variants"]

    if set(variants) != set(expected_variants):
        errors.append(
            f"{simulation_path} /variants : "
            "identifiants différents des 192 variantes validées."
        )

    for identifier, variant in variants.items():
        if (
            identifier in expected_variants
            and variant["speciesId"] != expected_variants[identifier]
        ):
            errors.append(
                f"{simulation_path} /variants/{identifier}/speciesId : "
                "rattachement différent du corpus validé."
            )


def main():
    project_root = Path(__file__).resolve().parents[2]
    documents = {}
    errors = []
    warnings = []
    passed_verdicts = 0

    document_checks = (
        validate_metadata,
        validate_metadata_fields,
        validate_document_structure,
        validate_collection_counts,
        validate_collection_identifiers,
        validate_reference_entity_fields,
        validate_reference_values,
        validate_treatment_group_references,
        validate_manifestation_fields,
        validate_additional_entity_fields,
        validate_profile_and_label_fields,
        validate_lot1_values,
        validate_simulation_fields,
        validate_patient_fields,
        validate_test_fields,
    )

    global_checks = (
        validate_cross_document_keys,
        validate_manifestation_references,
        validate_patient_manifestation_values,
        validate_relation_collections,
        validate_bibliography,
        validate_simulation_rules,
        validate_patient_rules,
        validate_analysis_rules,
        validate_c5_rules,
        validate_corpus_identifiers,
    )

    for relative_path in DATA_FILES:
        try:
            document = load_json(project_root / relative_path)

        except (OSError, ValueError) as error:
            errors.append(f"{relative_path} : {error}")
            continue

        documents[relative_path] = document

        for check in document_checks:
            check(document, relative_path, errors)

    for check in global_checks:
        if errors:
            break

        check(documents, errors)

    if not errors:
        passed_verdicts = validate_verdict_tests(documents, errors)
        collect_test_warnings(documents, warnings)

    if warnings:
        print("\nAvertissements :")

        for warning in warnings:
            print(f"  - {warning}")

    if errors:
        print("\nErreurs de validation :")

        for error in errors:
            print(f"  - {error}")

        return 1

    print(f"\nValidation réussie : {len(documents)} fichiers.")
    print(f"{passed_verdicts}/17 verdicts vérifiés sur les données.")
    print(
        "20 spécifications de parcours contrôlées, "
        "non exécutées dans le jeu."
    )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
