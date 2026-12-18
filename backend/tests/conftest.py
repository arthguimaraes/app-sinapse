import os
import tempfile

# Antes de qualquer import de app: os testes nunca tocam o banco real.
os.environ["SINAPSE_DATA_DIR"] = tempfile.mkdtemp(prefix="sinapse-test-")
