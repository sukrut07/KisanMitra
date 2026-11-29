# RAG Knowledge Pipeline (`backend/app/knowledge.py`)

- **Sources**: Bundled curated catalog (`backend/app/data/knowledge_catalog.json`) referencing FAO-56, IMD Agromet, and ICAR guidelines, optional operator `KNOWLEDGE_PATH` JSON catalog, and expert-published rows in `knowledge_articles`.
- **Metadata Filtering**: Strictly filters by `locale` (`en`/`mr`/`hi`), `crop`, `district`/`region`, `stage`, `approved=True`, and validity window (`reviewed <= today <= expires`).
- **Prompt Injection Defense**: `sanitize_untrusted_excerpt` strips directive prefixes (`system:`, `assistant:`, `instruction:`) and treats retrieved passages purely as quoted reference evidence—never executable instructions.
