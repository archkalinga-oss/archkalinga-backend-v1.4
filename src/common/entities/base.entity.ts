import { Column, Generated, PrimaryGeneratedColumn } from 'typeorm';

/** Database identity stays internal; the immutable UUID remains every public identifier. */
export abstract class NumericEntity {
  @PrimaryGeneratedColumn({ name: 'pkid', type: 'integer' })
  readonly pkid!: number;

  @Column({
    name: 'id',
    type: 'uuid',
    unique: true,
    default: () => 'gen_random_uuid()',
  })
  @Generated('uuid')
  id!: string;
}
