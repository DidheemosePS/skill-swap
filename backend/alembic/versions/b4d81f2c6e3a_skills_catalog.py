"""skills catalog

Revision ID: b4d81f2c6e3a
Revises: a7c3e9d41f08
Create Date: 2026-11-22 18:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b4d81f2c6e3a'
down_revision: Union[str, Sequence[str], None] = 'a7c3e9d41f08'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# The curated skills GET /skills suggests. A data migration rather than the seed script, so every
# database (dev, test, production) has the same catalog. The first eleven match frontend/src/data/mock/users.ts.
CATALOG = {
    'Programming': ['Python', 'React', 'SQL', 'JavaScript', 'TypeScript', 'Java', 'Go', 'Excel', 'Data Analysis', 'Machine Learning'],
    'Design': ['UI Design', 'Illustration', 'Graphic Design', 'Figma', 'UX Research'],
    'Languages': ['Spanish', 'French', 'English', 'German', 'Japanese', 'Mandarin', 'Hindi', 'Arabic'],
    'Communication': ['Public Speaking', 'Copywriting', 'Writing', 'Interview Prep'],
    'Music': ['Guitar', 'Piano', 'Singing', 'Music Production'],
    'Creative': ['Photography', 'Video Editing', 'Drawing'],
    'Business': ['Marketing', 'Product Management', 'Personal Finance', 'Sales'],
    'Lifestyle': ['Cooking', 'Yoga', 'Fitness', 'Chess'],
}

skills = sa.table(
    'skills',
    sa.column('name', sa.String),
    sa.column('category', sa.String),
    sa.column('is_custom', sa.Boolean),
)


def upgrade() -> None:
    """Upgrade schema."""
    rows = [{'name': name, 'category': category, 'is_custom': False} for category, names in CATALOG.items() for name in names]
    # A member may already have typed one of these as a custom skill; that row is kept (and stays custom)
    # rather than failing on the unique lower(name) index.
    for row in rows:
        op.execute(sa.text(
            'INSERT INTO skills (name, category, is_custom) VALUES (:name, :category, :is_custom) '
            'ON CONFLICT ((lower(name))) DO NOTHING'
        ).bindparams(**row))


def downgrade() -> None:
    """Downgrade schema."""
    # Only catalog rows nobody uses; a skill on someone's profile stays.
    names = [name for names in CATALOG.values() for name in names]
    op.execute(sa.text(
        'DELETE FROM skills WHERE is_custom = false AND name = ANY(:names) '
        'AND id NOT IN (SELECT skill_id FROM user_skills)'
    ).bindparams(sa.bindparam('names', names, type_=sa.ARRAY(sa.String))))
