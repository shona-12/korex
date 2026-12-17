"""Create internship applications

Revision ID: b44acd80a0e9
Revises: 8de692c6fe6b
Create Date: 2026-12-15 16:39:35.417762

"""
from datetime import datetime, timezone

from alembic import op
import sqlalchemy as sa


def utcnow_naive():
    return datetime.now(timezone.utc).replace(tzinfo=None)


# revision identifiers, used by Alembic.
revision = 'b44acd80a0e9'
down_revision = '8de692c6fe6b'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('internship_applications',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('first_name', sa.String(length=100), nullable=False),
        sa.Column('last_name', sa.String(length=100), nullable=False),
        sa.Column('email', sa.String(length=255), nullable=False),
        sa.Column('phone', sa.String(length=30), nullable=False),
        sa.Column('college', sa.String(length=255), nullable=False),
        sa.Column('area_of_interest', sa.String(length=255), nullable=False),
        sa.Column('current_year', sa.String(length=50), nullable=False),
        sa.Column('location', sa.String(length=255), nullable=False),
        sa.Column('technical_skills', sa.Text(), nullable=True),
        sa.Column('previous_experience', sa.Text(), nullable=True),
        sa.Column('availability', sa.String(length=50), nullable=False),
        sa.Column('motivation', sa.Text(), nullable=True),
        sa.Column('status', sa.String(length=30), default='NEW', nullable=False),
        sa.Column('created_at', sa.DateTime(), default=utcnow_naive, nullable=False),
        sa.Column('updated_at', sa.DateTime(), default=utcnow_naive, onupdate=utcnow_naive, nullable=True),
        sa.PrimaryKeyConstraint('id')
    )
    with op.batch_alter_table('internship_applications', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_internship_applications_email'), ['email'], unique=False)
        batch_op.create_index(batch_op.f('ix_internship_applications_status'), ['status'], unique=False)


def downgrade():
    with op.batch_alter_table('internship_applications', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_internship_applications_status'))
        batch_op.drop_index(batch_op.f('ix_internship_applications_email'))

    op.drop_table('internship_applications')
