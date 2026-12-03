import React from 'react';
import {connect} from 'react-redux';
import PropTypes from 'prop-types';
import InvalidProjectModal from '../components/tw-invalid-project-modal/invalid-project-modal.jsx';
import {closeInvalidProjectModal, openRestorePointModal} from '../reducers/modals';
import {currentMenuRules} from '../lib/kishufiya-menus.js';

const TWInvalidProjectModal = props => (
    <InvalidProjectModal {...props} />
);

TWInvalidProjectModal.propTypes = {
    onClickRestorePoints: PropTypes.func,
    onClose: PropTypes.func,
    error: PropTypes.any,
    restorePointsShown: PropTypes.bool
};

const mapStateToProps = state => ({
    error: state.scratchGui.tw.projectError,
    // the same switch as the menu item (kishufiya-menus.js): a child has no restore points, here either
    restorePointsShown: currentMenuRules().restorePoints
});

const mapDispatchToProps = dispatch => ({
    onClickRestorePoints: () => {
        dispatch(closeInvalidProjectModal());
        dispatch(openRestorePointModal());
    },
    onClose: () => dispatch(closeInvalidProjectModal())
});

export default connect(
    mapStateToProps,
    mapDispatchToProps
)(TWInvalidProjectModal);
