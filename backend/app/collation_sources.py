"""Prefer complete, available source documents to their unchanged summaries."""
from collections import Counter


def prefer_sources(documents, records, limit):
    by_digest = {doc["digest"]: doc for doc in documents}

    def originals(doc, visiting):
        if doc["digest"] in visiting:
            return None
        record = records.get(doc["relative"], {})
        sources = record.get("sourceDigests", [])
        if not sources or record.get("digest") != doc["digest"]:
            return [doc]
        if any(value not in by_digest for value in sources):
            return None
        leaves = {}
        for value in sources:
            resolved = originals(by_digest[value], visiting | {doc["digest"]})
            if resolved is None:
                return None
            leaves.update({item["digest"]: item for item in resolved})
        return list(leaves.values()) if len(leaves) <= limit else None

    suppressed = set()
    boosts = {}
    for doc in documents:
        resolved = originals(doc, set())
        if resolved and all(item is not doc for item in resolved):
            suppressed.add(doc["sourceId"])
            for source in resolved:
                boosts.setdefault(source["sourceId"], Counter()).update(doc["counts"])
    for doc in documents:
        # A summary may match a query using different wording than its originals.
        doc["counts"].update(boosts.get(doc["sourceId"], {}))
    return [doc for doc in documents if doc["sourceId"] not in suppressed]
